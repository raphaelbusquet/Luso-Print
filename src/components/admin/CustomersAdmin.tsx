import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { useIsMobile } from '../../hooks/useIsMobile'
import {
  PAYMENT_STATUS_LABEL, statusLabel, money, formatDate, formatAddress,
  type Customer, type CustomerWithStats, type Order,
} from './types'
import {
  inputStyle, cardStyle, cardTitleStyle, primaryButton, ghostButton, linkButton,
  Badge, Modal, CustomerForm, emptyCustomerDraft, validateCustomerDraft, draftToRow, downloadCsv,
  type CustomerDraft,
} from './ui'
import { AddOrderModal, paymentTone } from './OrdersAdmin'

const toDraft = (c: Customer): CustomerDraft => ({
  name: c.name, email: c.email, phone: c.phone ?? '', nif: c.nif ?? '',
  address_line: c.address_line ?? '', postal_code: c.postal_code ?? '', city: c.city ?? '',
  country: c.country ?? 'Portugal', notes: c.notes ?? '',
})

/* ─── Novo cliente ─── */
function NewCustomerModal({ onClose, onCreated }: { onClose: () => void; onCreated: (c: Customer) => void }) {
  const [draft, setDraft] = useState<CustomerDraft>(emptyCustomerDraft())
  const [errors, setErrors] = useState<Partial<Record<keyof CustomerDraft, string>>>({})
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const save = async () => {
    const errs = validateCustomerDraft(draft)
    setErrors(errs)
    if (Object.keys(errs).length) return
    setSaving(true)
    const { data, error: err } = await supabase.from('customers').insert(draftToRow(draft)).select().single()
    setSaving(false)
    if (err) {
      setError(err.code === '23505' ? 'Já existe um cliente com este e-mail.' : err.message)
      return
    }
    onCreated(data)
    onClose()
  }

  return (
    <Modal title="Novo cliente" onClose={onClose}>
      <CustomerForm value={draft} onChange={setDraft} errors={errors} />
      {error && <div style={{ fontSize: 12, color: 'var(--terracotta)', marginTop: 12 }}>{error}</div>}
      <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end', marginTop: 20, flexWrap: 'wrap' }}>
        <button onClick={onClose} style={ghostButton}>Cancelar</button>
        <button onClick={save} disabled={saving} style={primaryButton(!saving)}>{saving ? 'A guardar…' : 'Criar cliente'}</button>
      </div>
    </Modal>
  )
}

/* ─── Ficha do cliente ─── */
function CustomerDetail({
  customerId, onBack, onChanged, onDeleted, onOpenOrder,
}: {
  customerId: string
  onBack: () => void
  onChanged: () => void
  onDeleted: () => void
  onOpenOrder: (orderId: string) => void
}) {
  const isMobile = useIsMobile()
  const [customer, setCustomer] = useState<Customer | null>(null)
  const [draft, setDraft] = useState<CustomerDraft>(emptyCustomerDraft())
  const [errors, setErrors] = useState<Partial<Record<keyof CustomerDraft, string>>>({})
  const [orders, setOrders] = useState<Order[]>([])
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [showNewOrder, setShowNewOrder] = useState(false)

  useEffect(() => {
    supabase.from('customers').select('*').eq('id', customerId).single().then(({ data }) => {
      if (data) { setCustomer(data); setDraft(toDraft(data)) }
    })
    supabase.from('orders').select('*').eq('customer_id', customerId).order('created_at', { ascending: false })
      .then(({ data }) => { if (data) setOrders(data) })
  }, [customerId])

  if (!customer) return <div style={{ color: 'var(--ink-mute)', fontSize: 13, padding: '40px 0' }}>A carregar…</div>

  const dirty = JSON.stringify(draft) !== JSON.stringify(toDraft(customer))
  const paidTotal = orders.filter(o => o.payment_status === 'paid').reduce((s, o) => s + Number(o.total), 0)

  const save = async () => {
    const errs = validateCustomerDraft(draft)
    setErrors(errs)
    if (Object.keys(errs).length) return
    setSaving(true)
    setMessage('')
    const { data, error } = await supabase.from('customers').update(draftToRow(draft)).eq('id', customer.id).select().single()
    setSaving(false)
    if (error) { setMessage(error.code === '23505' ? 'Já existe outro cliente com este e-mail.' : error.message); return }
    setCustomer(data)
    setDraft(toDraft(data))
    setMessage('Guardado.')
    onChanged()
  }

  const remove = async () => {
    const { error } = await supabase.from('customers').delete().eq('id', customer.id)
    if (error) { setMessage(error.message); return }
    onDeleted()
  }

  return (
    <div>
      <button onClick={onBack} style={{ ...linkButton, marginBottom: 24 }}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M19 12H5M5 12l7-7M5 12l7 7"/></svg>
        Todos os clientes
      </button>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12, marginBottom: 24 }}>
        <div>
          <div className="serif" style={{ fontSize: 24, fontWeight: 400 }}>{customer.name}</div>
          <div style={{ fontSize: 12, color: 'var(--ink-mute)', marginTop: 4 }}>
            Cliente desde {formatDate(customer.created_at)}
          </div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontFamily: 'var(--serif)', fontSize: 22 }}>{money(paidTotal)}</div>
          <div style={{ fontSize: 11, color: 'var(--ink-mute)', marginTop: 2 }}>
            pago · {orders.length} {orders.length === 1 ? 'pedido' : 'pedidos'}
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '3fr 2fr', gap: 16, alignItems: 'start' }}>
        <div style={cardStyle}>
          <div style={cardTitleStyle}>Dados</div>
          <CustomerForm value={draft} onChange={d => { setDraft(d); setMessage('') }} errors={errors} />
          <div style={{ display: 'flex', gap: 10, justifyContent: 'space-between', alignItems: 'center', marginTop: 18, flexWrap: 'wrap' }}>
            <div>
              {!confirmDelete ? (
                <button onClick={() => setConfirmDelete(true)} style={{ ...linkButton, fontSize: 10, color: 'var(--ink-mute)' }}>Eliminar cliente</button>
              ) : (
                <span style={{ fontSize: 11, color: 'var(--ink-soft)', display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                  Os pedidos ficam guardados, sem ligação.
                  <button onClick={remove} style={{ ...linkButton, fontSize: 10, color: 'var(--terracotta)' }}>Confirmar</button>
                  <button onClick={() => setConfirmDelete(false)} style={{ ...linkButton, fontSize: 10 }}>Não</button>
                </span>
              )}
            </div>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
              {message && <span style={{ fontSize: 11, color: message === 'Guardado.' ? 'rgb(50,140,70)' : 'var(--terracotta)' }}>{message}</span>}
              <button onClick={save} disabled={!dirty || saving} style={primaryButton(dirty && !saving)}>
                {saving ? 'A guardar…' : 'Guardar'}
              </button>
            </div>
          </div>
        </div>

        <div style={cardStyle}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <div style={{ ...cardTitleStyle, marginBottom: 0 }}>Pedidos</div>
            <button onClick={() => setShowNewOrder(true)} style={{ ...linkButton, fontSize: 10, color: 'var(--terracotta)' }}>+ Novo pedido</button>
          </div>
          {orders.length === 0 && <div style={{ fontSize: 12, color: 'var(--ink-mute)' }}>Sem pedidos.</div>}
          {orders.map(o => (
            <button key={o.id} onClick={() => onOpenOrder(o.id)} style={{
              display: 'block', width: '100%', textAlign: 'left', padding: '10px 0', border: 'none',
              borderBottom: '1px solid var(--rule)', background: 'transparent', cursor: 'pointer', fontFamily: 'inherit',
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 12 }}>
                <span style={{ color: 'var(--ink)' }}>#{o.order_number}</span>
                <span style={{ fontFamily: 'var(--serif)', fontSize: 14 }}>{money(o.total)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginTop: 6, alignItems: 'center' }}>
                <span style={{ fontSize: 11, color: 'var(--ink-mute)' }}>{formatDate(o.created_at)} · {statusLabel(o.status)}</span>
                <Badge tone={paymentTone(o.payment_status)}>{PAYMENT_STATUS_LABEL[o.payment_status]}</Badge>
              </div>
            </button>
          ))}
        </div>
      </div>

      {showNewOrder && (
        <AddOrderModal
          presetCustomer={customer}
          onClose={() => setShowNewOrder(false)}
          onCreated={o => { setOrders(prev => [o, ...prev]); onChanged() }}
        />
      )}
    </div>
  )
}

/* ─── Lista de clientes ─── */
export function CustomersAdmin({
  initialCustomerId, onInitialConsumed, onOpenOrder,
}: {
  initialCustomerId?: string | null
  onInitialConsumed?: () => void
  onOpenOrder: (orderId: string) => void
}) {
  const isMobile = useIsMobile()
  const [customers, setCustomers] = useState<CustomerWithStats[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(initialCustomerId ?? null)
  const [showNew, setShowNew] = useState(false)

  const load = () =>
    supabase.from('customers_with_stats').select('*').order('created_at', { ascending: false })
      .then(({ data }) => { if (data) setCustomers(data); setLoading(false) })

  useEffect(() => { load() }, [])

  useEffect(() => {
    if (initialCustomerId) { setSelectedId(initialCustomerId); onInitialConsumed?.() }
  }, [initialCustomerId]) // eslint-disable-line react-hooks/exhaustive-deps

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return customers
    const qDigits = q.replace(/\s/g, '')
    return customers.filter(c =>
      c.name.toLowerCase().includes(q) || c.email.includes(q) ||
      (c.phone ?? '').replace(/\s/g, '').includes(qDigits) || (c.nif ?? '').includes(qDigits) ||
      (c.city ?? '').toLowerCase().includes(q),
    )
  }, [customers, search])

  const exportCsv = () => {
    downloadCsv(
      `lusoprint-clientes-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Nome', 'E-mail', 'Telefone', 'NIF', 'Morada', 'Código postal', 'Localidade', 'País', 'Pedidos', 'Total pago (€)', 'Último pedido', 'Cliente desde'],
      filtered.map(c => [
        c.name, c.email, c.phone, c.nif, c.address_line, c.postal_code, c.city, c.country,
        c.orders_count, Number(c.total_paid).toFixed(2).replace('.', ','),
        c.last_order_at ? formatDate(c.last_order_at) : '', formatDate(c.created_at),
      ]),
    )
  }

  if (selectedId) {
    return (
      <CustomerDetail
        customerId={selectedId}
        onBack={() => setSelectedId(null)}
        onChanged={load}
        onDeleted={() => { setSelectedId(null); load() }}
        onOpenOrder={onOpenOrder}
      />
    )
  }

  return (
    <div>
      <div style={{ display: 'flex', gap: 12, marginBottom: 20, alignItems: 'center', flexWrap: isMobile ? 'wrap' : 'nowrap' }}>
        <div style={{ flex: 1, position: 'relative', minWidth: 220 }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--ink-mute)', pointerEvents: 'none' }}>
            <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
          </svg>
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Pesquisar por nome, e-mail, telefone, NIF ou localidade…"
            style={{ ...inputStyle, padding: '11px 14px 11px 40px', borderRadius: 8 }}
          />
        </div>
        <button onClick={exportCsv} disabled={filtered.length === 0} style={{ ...ghostButton, borderRadius: 8 }}>Exportar CSV</button>
        <button onClick={() => setShowNew(true)} style={{ ...primaryButton(), borderRadius: 8 }}>+ Novo cliente</button>
      </div>

      {!loading && (
        <div style={{ fontSize: 11, color: 'var(--ink-mute)', marginBottom: 14, letterSpacing: '0.04em' }}>
          {filtered.length} {filtered.length === 1 ? 'cliente' : 'clientes'}
        </div>
      )}

      {loading ? (
        <div style={{ color: 'var(--ink-mute)', fontSize: 13, padding: '40px 0' }}>A carregar…</div>
      ) : filtered.length === 0 ? (
        <div style={{ color: 'var(--ink-mute)', fontSize: 13, padding: '40px 0', textAlign: 'center' }}>
          {search ? 'Nenhum cliente encontrado.' : 'Nenhum cliente ainda.'}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {filtered.map(c => (
            <button
              key={c.id}
              onClick={() => setSelectedId(c.id)}
              style={{
                display: 'flex', alignItems: isMobile ? 'flex-start' : 'center', justifyContent: 'space-between',
                flexDirection: isMobile ? 'column' : 'row', gap: isMobile ? 8 : 16,
                padding: '16px 20px', background: 'var(--paper)', borderRadius: 8,
                border: '1px solid var(--rule)', cursor: 'pointer', textAlign: 'left',
                boxShadow: '0 1px 3px rgba(43,39,34,0.05)', transition: 'box-shadow 160ms',
                fontFamily: 'inherit', width: '100%',
              }}
              onMouseEnter={e => (e.currentTarget.style.boxShadow = '0 4px 16px rgba(43,39,34,0.10)')}
              onMouseLeave={e => (e.currentTarget.style.boxShadow = '0 1px 3px rgba(43,39,34,0.05)')}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0, maxWidth: '100%' }}>
                <span style={{ fontSize: 14, color: 'var(--ink)', fontWeight: 500 }}>{c.name}</span>
                <span style={{ fontSize: 11, color: 'var(--ink-mute)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {[c.email, c.phone, c.nif && `NIF ${c.nif}`].filter(Boolean).join(' · ')}
                </span>
                {formatAddress(c) && (
                  <span style={{ fontSize: 11, color: 'var(--ink-mute)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{formatAddress(c)}</span>
                )}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexShrink: 0 }}>
                <div style={{ textAlign: isMobile ? 'left' : 'right' }}>
                  <div style={{ fontFamily: 'var(--serif)', fontSize: 16, color: 'var(--ink)' }}>{money(c.total_paid)}</div>
                  <div style={{ fontSize: 10, color: 'var(--ink-mute)', marginTop: 2 }}>
                    {c.orders_count} {c.orders_count === 1 ? 'pedido' : 'pedidos'}
                    {c.last_order_at ? ` · último ${formatDate(c.last_order_at)}` : ''}
                  </div>
                </div>
                {!isMobile && <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--ink-mute)" strokeWidth="1.8"><path d="M9 18l6-6-6-6"/></svg>}
              </div>
            </button>
          ))}
        </div>
      )}

      {showNew && (
        <NewCustomerModal
          onClose={() => setShowNew(false)}
          onCreated={c => { load(); setSelectedId(c.id) }}
        />
      )}
    </div>
  )
}
