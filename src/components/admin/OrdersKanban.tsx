import { useState, type DragEvent } from 'react'
import { supabase } from '../../lib/supabase'
import { money, formatDate, PAYMENT_METHOD_LABEL, type Order } from './types'

type ColId = 'unpaid' | 'paid' | 'making' | 'shipped' | 'delivered'

const COLUMNS: { id: ColId; label: string; accent: string }[] = [
  { id: 'unpaid', label: 'Por pagar', accent: 'var(--terracotta)' },
  { id: 'paid', label: 'Pago', accent: 'var(--olive)' },
  { id: 'making', label: 'Em fabrico', accent: '#B8956A' },
  { id: 'shipped', label: 'Enviado', accent: '#7E95A8' },
  { id: 'delivered', label: 'Entregue', accent: 'rgb(50,140,70)' },
]

// Em que coluna o pedido está, a partir do estado e do pagamento.
export function columnOf(o: Order): ColId | null {
  if (o.payment_status === 'cancelled' || o.payment_status === 'refunded') return null
  if (o.status === 'delivered') return 'delivered'
  if (o.status === 'shipped') return 'shipped'
  if (o.status === 'preparing') return 'making'
  return o.payment_status === 'paid' ? 'paid' : 'unpaid'
}

// O que muda no estado/pagamento ao largar o pedido numa coluna.
function patchFor(o: Order, col: ColId): Partial<Order> {
  const patch: Partial<Order> = {}
  const set = <K extends keyof Order>(k: K, v: Order[K]) => { if (o[k] !== v) patch[k] = v }
  switch (col) {
    case 'unpaid': set('payment_status', 'pending'); set('status', 'received'); break
    case 'paid': set('payment_status', 'paid'); if (o.status !== 'received') set('status', 'processed'); break
    case 'making': set('status', 'preparing'); break
    case 'shipped': set('status', 'shipped'); break
    case 'delivered': set('status', 'delivered'); break
  }
  return patch
}

// Ordem dentro da coluna: posição manual; sem posição, os mais recentes primeiro.
const rankOf = (o: Order) => o.kanban_rank ?? -new Date(o.created_at).getTime() / 1000
const byRank = (a: Order, b: Order) => rankOf(a) - rankOf(b)

// Onde o cartão vai entrar: antes/depois de um cartão (anchor) ou no topo (anchor null).
type Drop = { col: ColId; anchorId: string | null; after: boolean }

function rankForDrop(list: Order[], movingId: string, drop: Drop): number {
  const others = list.filter(o => o.id !== movingId)
  let index = 0
  if (drop.anchorId) {
    const i = others.findIndex(o => o.id === drop.anchorId)
    index = i === -1 ? 0 : i + (drop.after ? 1 : 0)
  }
  const prev = others[index - 1]
  const next = others[index]
  if (prev && next) return (rankOf(prev) + rankOf(next)) / 2
  if (next) return rankOf(next) - 1
  if (prev) return rankOf(prev) + 1
  return 0
}

export function OrdersKanban({
  orders, onOpen, onUpdated,
}: {
  orders: Order[]
  onOpen: (o: Order) => void
  onUpdated: (o: Order) => void
}) {
  const [dragId, setDragId] = useState<string | null>(null)
  const [drop, setDrop] = useState<Drop | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [error, setError] = useState('')

  const byCol = (col: ColId) => orders.filter(o => columnOf(o) === col).sort(byRank)

  const move = async (o: Order, target: Drop) => {
    const kanban_rank = rankForDrop(byCol(target.col), o.id, target)
    const patch: Partial<Order> = { ...patchFor(o, target.col) }
    if (kanban_rank !== o.kanban_rank) patch.kanban_rank = kanban_rank
    if (Object.keys(patch).length === 0) return
    setError('')
    setBusyId(o.id)
    onUpdated({ ...o, ...patch }) // otimista
    const { data, error: err } = await supabase.from('orders').update(patch).eq('id', o.id).select().single()
    setBusyId(null)
    if (err || !data) {
      onUpdated(o) // desfaz
      setError(`Não foi possível mover #${o.order_number}: ${err?.message ?? 'erro'}`)
      return
    }
    onUpdated(data)
  }

  const finishDrop = (fallback: Drop) => (e: DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    const target = drop?.col === fallback.col ? drop : fallback
    const id = e.dataTransfer.getData('text/plain') || dragId
    const o = orders.find(x => x.id === id)
    setDrop(null)
    setDragId(null)
    if (o && !(target.anchorId === o.id)) move(o, target)
  }

  const hidden = orders.filter(o => columnOf(o) === null).length

  const Indicator = ({ show }: { show: boolean }) => (
    <div aria-hidden style={{ height: show ? 3 : 0, margin: show ? '2px 4px' : 0, borderRadius: 2, background: 'var(--terracotta)', transition: 'height 80ms' }} />
  )

  return (
    <div>
      <div style={{ fontSize: 11, color: 'var(--ink-mute)', marginBottom: 12, lineHeight: 1.6 }}>
        Arraste os cartões: largados na coluna vão para o topo; largados sobre outro cartão ficam nessa posição.
        As setas levam para o topo da coluna ao lado. Mudar de etapa envia ao cliente o e-mail correspondente.
        {hidden > 0 && ` ${hidden} cancelado(s) ou reembolsado(s) não aparecem no quadro.`}
      </div>
      {error && <div style={{ fontSize: 12, color: 'var(--terracotta)', marginBottom: 12 }}>{error}</div>}

      <div style={{ display: 'flex', gap: 12, overflowX: 'auto', paddingBottom: 12, alignItems: 'flex-start' }}>
        {COLUMNS.map((col, ci) => {
          const list = byCol(col.id)
          const total = list.reduce((s, o) => s + Number(o.total), 0)
          const isOver = drop?.col === col.id
          const topDrop = isOver && drop?.anchorId === null
          return (
            <section
              key={col.id}
              aria-label={col.label}
              onDragOver={e => {
                e.preventDefault()
                e.dataTransfer.dropEffect = 'move'
                if (drop?.col !== col.id || drop.anchorId !== null) setDrop({ col: col.id, anchorId: null, after: false })
              }}
              onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDrop(null) }}
              onDrop={finishDrop({ col: col.id, anchorId: null, after: false })}
              style={{
                flex: '1 1 0', minWidth: 196, maxWidth: 320, minHeight: 200, padding: 0,
                background: isOver ? 'rgba(43,39,34,0.07)' : 'rgba(43,39,34,0.035)',
                borderRadius: 10, border: isOver ? '1.5px dashed var(--ink-mute)' : '1.5px solid transparent',
                transition: 'background 150ms',
              }}
            >
              <div style={{ padding: '14px 14px 10px', borderTop: `3px solid ${col.accent}`, borderRadius: '10px 10px 0 0' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
                  <span style={{ fontSize: 10, letterSpacing: '0.2em', textTransform: 'uppercase', color: 'var(--ink)' }}>{col.label}</span>
                  <span style={{ fontSize: 11, color: 'var(--ink-mute)' }}>{list.length}</span>
                </div>
                <div style={{ fontSize: 11, color: 'var(--ink-mute)', marginTop: 4 }}>{money(total)}</div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '0 10px 12px' }}>
                <Indicator show={topDrop} />
                {list.length === 0 && (
                  <div style={{ fontSize: 11, color: 'var(--ink-mute)', textAlign: 'center', padding: '18px 0' }}>Sem pedidos</div>
                )}
                {list.map(o => {
                  const prev = COLUMNS[ci - 1]
                  const next = COLUMNS[ci + 1]
                  const anchored = isOver && drop?.anchorId === o.id && dragId !== o.id
                  return (
                    <div key={o.id}>
                      <Indicator show={anchored && !drop!.after} />
                      <article
                        draggable
                        data-order={o.order_number}
                        onDragStart={e => { setDragId(o.id); e.dataTransfer.setData('text/plain', o.id); e.dataTransfer.effectAllowed = 'move' }}
                        onDragEnd={() => { setDragId(null); setDrop(null) }}
                        onDragOver={e => {
                          e.preventDefault()
                          e.stopPropagation()
                          e.dataTransfer.dropEffect = 'move'
                          const r = e.currentTarget.getBoundingClientRect()
                          const after = e.clientY > r.top + r.height / 2
                          if (drop?.col !== col.id || drop.anchorId !== o.id || drop.after !== after) {
                            setDrop({ col: col.id, anchorId: o.id, after })
                          }
                        }}
                        onDrop={finishDrop({ col: col.id, anchorId: null, after: false })}
                        style={{
                          background: 'var(--paper)', borderRadius: 8, border: '1px solid var(--rule)',
                          boxShadow: '0 1px 3px rgba(43,39,34,0.06)', cursor: 'grab',
                          opacity: dragId === o.id || busyId === o.id ? 0.5 : 1, transition: 'opacity 150ms',
                        }}
                      >
                        <button
                          onClick={() => onOpen(o)}
                          style={{ display: 'block', width: '100%', textAlign: 'left', padding: '12px 14px 8px', border: 'none', background: 'transparent', cursor: 'pointer', fontFamily: 'inherit' }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                            <span style={{ fontSize: 13, color: 'var(--ink)', fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{o.customer_name}</span>
                            <span style={{ fontFamily: 'var(--serif)', fontSize: 14, color: 'var(--ink)', flexShrink: 0 }}>{money(o.total)}</span>
                          </div>
                          <div style={{ fontSize: 10, color: 'var(--ink-mute)', marginTop: 4 }}>
                            #{o.order_number} · {formatDate(o.created_at)}
                          </div>
                          <div style={{ fontSize: 11, color: 'var(--ink-soft)', marginTop: 6, lineHeight: 1.4 }}>
                            {o.items.slice(0, 2).map(i => `${i.qty}× ${i.name}`).join(' · ')}
                            {o.items.length > 2 && ` · +${o.items.length - 2}`}
                          </div>
                          {o.payment_status === 'pending' && o.payment_claimed_at && (
                            <div style={{ fontSize: 10, color: 'rgb(50,140,70)', marginTop: 6, letterSpacing: '0.04em' }}>● Cliente diz que pagou — confirmar</div>
                          )}
                          {o.payment_status === 'pending' && o.payment_method === 'stripe' && (
                            <div style={{ fontSize: 10, color: 'var(--ink-mute)', marginTop: 6 }}>Cartão: pagamento não concluído</div>
                          )}
                          {(o.payment_method !== 'manual' || o.price_check === 'review') && (
                            <div style={{ fontSize: 10, color: 'var(--ink-mute)', marginTop: 6 }}>
                              {PAYMENT_METHOD_LABEL[o.payment_method]}
                              {o.price_check === 'review' && <span style={{ color: 'var(--terracotta)' }}> · conferir preço</span>}
                            </div>
                          )}
                        </button>
                        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0 8px 8px' }}>
                          <ArrowButton label={prev && `Mover para ${prev.label}`} dir="left" onClick={() => prev && move(o, { col: prev.id, anchorId: null, after: false })} />
                          <ArrowButton label={next && `Mover para ${next.label}`} dir="right" onClick={() => next && move(o, { col: next.id, anchorId: null, after: false })} />
                        </div>
                      </article>
                      <Indicator show={anchored && drop!.after} />
                    </div>
                  )
                })}
              </div>
            </section>
          )
        })}
      </div>
    </div>
  )
}

function ArrowButton({ label, dir, onClick }: { label?: string; dir: 'left' | 'right'; onClick: () => void }) {
  if (!label) return <span />
  return (
    <button
      onClick={onClick} title={label} aria-label={label}
      style={{
        width: 28, height: 24, borderRadius: 999, border: '1px solid var(--rule)', background: 'transparent',
        cursor: 'pointer', color: 'var(--ink-soft)', display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}
    >
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        {dir === 'left' ? <path d="M15 18l-6-6 6-6" /> : <path d="M9 18l6-6-6-6" />}
      </svg>
    </button>
  )
}
