import { useState, useEffect, useMemo, type CSSProperties } from 'react'
import { supabase } from '../../lib/supabase'
import { useIsMobile } from '../../hooks/useIsMobile'
import {
  ORDER_STEPS, PAYMENT_METHOD_LABEL, PAYMENT_STATUS_LABEL,
  statusLabel, money, formatDate, formatAddress, formatShipping,
  type Order, type OrderItem, type OrderEvent, type Customer,
  type PaymentMethod, type PaymentStatus,
} from './types'
import {
  inputStyle, selectStyle, labelStyle, cardStyle, cardTitleStyle, primaryButton, ghostButton, linkButton,
  Badge, Modal, Field, CustomerForm, emptyCustomerDraft, validateCustomerDraft, draftToRow,
  type CustomerDraft,
} from './ui'
import { OrdersKanban } from './OrdersKanban'
import { CODE_CATALOG, type CatalogEntry } from './productCatalog'

const stepIndex = (status: string) => ORDER_STEPS.findIndex(s => s.id === status)

export const paymentTone = (s: PaymentStatus) =>
  s === 'paid' ? 'ok' : s === 'pending' ? 'warn' : s === 'cancelled' ? 'bad' : 'neutral'

const statusTone = (s: string) => (s === 'delivered' ? 'ok' : s === 'received' ? 'neutral' : 'warn')

/* ─── Timeline ─── */
function Timeline({ status, onAdvance }: { status: string; onAdvance: (s: string) => void }) {
  const current = stepIndex(status)
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 0, overflowX: 'auto', padding: '8px 0 16px' }}>
      {ORDER_STEPS.map((step, i) => {
        const done = i <= current
        const isActive = i === current
        const canClick = i !== current

        return (
          <div key={step.id} style={{ display: 'flex', alignItems: 'flex-start', flex: i < ORDER_STEPS.length - 1 ? 1 : 'none' }}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, minWidth: 80 }}>
              <button
                onClick={() => canClick && onAdvance(step.id)}
                title={canClick ? (i < current ? `Voltar para "${step.label}"` : `Avançar para "${step.label}"`) : step.label}
                style={{
                  width: 36, height: 36, borderRadius: '50%',
                  background: done ? (isActive ? 'var(--terracotta)' : 'var(--ink)') : 'var(--linen)',
                  outline: isActive ? '3px solid rgba(201,130,110,0.3)' : 'none',
                  outlineOffset: 2,
                  border: done ? 'none' : '2px solid var(--rule)',
                  cursor: canClick ? 'pointer' : 'default',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  transition: 'all 200ms',
                  flexShrink: 0,
                }}
              >
                {done
                  ? <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5"><polyline points="20 6 9 17 4 12"/></svg>
                  : <div style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--rule)' }} />
                }
              </button>
              <span style={{
                fontSize: 10, letterSpacing: '0.08em', textAlign: 'center',
                color: done ? 'var(--ink)' : 'var(--ink-mute)',
                fontWeight: isActive ? 600 : 400,
                lineHeight: 1.3, maxWidth: 76,
              }}>
                {step.label}
              </span>
            </div>
            {i < ORDER_STEPS.length - 1 && (
              <div style={{
                flex: 1, height: 2, marginTop: 17,
                background: i < current ? 'var(--ink)' : 'var(--rule)',
                transition: 'background 300ms',
                minWidth: 24,
              }} />
            )}
          </div>
        )
      })}
    </div>
  )
}

/* ─── Novo pedido ─── */
type CustomerLite = Pick<Customer, 'id' | 'name' | 'email' | 'phone' | 'nif' | 'address_line' | 'postal_code' | 'city' | 'country'>

const PAYABLE: PaymentMethod[] = ['stripe', 'mbway', 'transfer']

// Link público da encomenda para a cliente ver os produtos e pagar (cartão → Stripe; MB WAY/transferência → dados).
export function PaymentLink({ order }: { order: Order }) {
  const [copied, setCopied] = useState(false)
  if (!order.public_token) return null
  const url = `${window.location.origin}/encomenda/${order.public_token}`
  const first = order.customer_name.split(' ')[0]
  const how = order.payment_method === 'stripe' ? 'pode ver os produtos e pagar com cartão' : 'tem os produtos e os dados para o pagamento'
  const text = `Olá ${first}! Aqui está a sua encomenda Lusoprint #${order.order_number} (${money(order.total)}). Neste link ${how}: ${url}`
  let phone = (order.customer_phone ?? '').replace(/\D/g, '')
  if (phone.length === 9 && phone.startsWith('9')) phone = `351${phone}`
  const btn: CSSProperties = { ...ghostButton, padding: '8px 14px', fontSize: 10, textDecoration: 'none', display: 'inline-flex', alignItems: 'center' }
  return (
    <div style={{ border: '1px solid var(--rule)', borderRadius: 6, padding: 14, background: 'var(--linen)' }}>
      <div style={{ ...labelStyle, marginBottom: 6 }}>{order.payment_method === 'stripe' ? 'Link de pagamento (cartão)' : 'Link da encomenda (dados de pagamento)'}</div>
      <div style={{ fontSize: 12, color: 'var(--ink)', wordBreak: 'break-all', marginBottom: 10 }}>{url}</div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button style={btn} onClick={() => { navigator.clipboard?.writeText(text).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1800) }).catch(() => {}) }}>
          {copied ? '✓ Copiado' : 'Copiar mensagem com link'}
        </button>
        {phone && <a style={btn} href={`https://wa.me/${phone}?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer">Enviar por WhatsApp</a>}
        <a style={btn} href={`mailto:${order.customer_email}?subject=${encodeURIComponent(`Encomenda Lusoprint #${order.order_number}`)}&body=${encodeURIComponent(text)}`}>E-mail</a>
        <a style={btn} href={url} target="_blank" rel="noreferrer">Abrir</a>
      </div>
    </div>
  )
}

export function AddOrderModal({
  onClose, onCreated, presetCustomer,
}: {
  onClose: () => void
  onCreated: (o: Order) => void
  presetCustomer?: CustomerLite
}) {
  const [mode, setMode] = useState<'existing' | 'new'>('existing')
  const [customers, setCustomers] = useState<CustomerLite[]>([])
  const [picked, setPicked] = useState<CustomerLite | null>(presetCustomer ?? null)
  const [query, setQuery] = useState('')
  const [draft, setDraft] = useState<CustomerDraft>(emptyCustomerDraft())
  const [draftErrors, setDraftErrors] = useState<Partial<Record<keyof CustomerDraft, string>>>({})

  const [items, setItems] = useState<OrderItem[]>([{ name: '', qty: 1, price: 0 }])
  const [shipping, setShipping] = useState(0)
  const [notes, setNotes] = useState('')
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('mbway')
  const [alreadyPaid, setAlreadyPaid] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [created, setCreated] = useState<Order | null>(null)
  // Sugestões: tabela products do banco (inclui Natal, Funko…); enquanto carrega, a lista do código.
  const [catalog, setCatalog] = useState<CatalogEntry[]>(CODE_CATALOG)
  useEffect(() => {
    // Preço e foto com as alterações da aba Produtos por cima.
    supabase.from('products').select('id,name,price,img,edit_price,price_override,images_override').eq('active', true).neq('category', 'Destaques (antigos)').order('category').order('name')
      .then(({ data }) => {
        if (data?.length) setCatalog(data.map(p => ({
          productId: p.id, name: p.name,
          price: Number(p.edit_price && p.price_override != null ? p.price_override : p.price),
          img: p.images_override?.[0] ?? p.img ?? undefined,
        })))
      })
  }, [])

  useEffect(() => {
    if (presetCustomer) return
    supabase
      .from('customers')
      .select('id,name,email,phone,nif,address_line,postal_code,city,country')
      .order('name')
      .then(({ data }) => { if (data) setCustomers(data) })
  }, [presetCustomer])

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return []
    const qDigits = q.replace(/\s/g, '')
    return customers.filter(c =>
      c.name.toLowerCase().includes(q) || c.email.includes(q) ||
      (c.phone ?? '').replace(/\s/g, '').includes(qDigits) || (c.nif ?? '').includes(qDigits),
    ).slice(0, 6)
  }, [customers, query])

  const subtotal = items.reduce((s, i) => s + i.qty * i.price, 0)
  const total = Math.round((subtotal + shipping) * 100) / 100

  const setItem = (idx: number, field: keyof OrderItem, val: string | number) =>
    setItems(prev => prev.map((it, i) => i === idx ? { ...it, [field]: val } : it))
  // Escrever/escolher o nome de um produto da loja preenche o preço e guarda a foto; texto livre limpa-os.
  const setItemName = (idx: number, name: string) =>
    setItems(prev => prev.map((it, i) => {
      if (i !== idx) return it
      const hit = catalog.find(e => e.name === name.trim())
      if (hit) return { ...it, name: hit.name, price: hit.price, productId: hit.productId, img: hit.img }
      if (!it.productId) return { ...it, name }
      const { productId: _p, img: _i, ...rest } = it
      return { ...rest, name }
    }))
  const addItem = () => setItems(prev => [...prev, { name: '', qty: 1, price: 0 }])
  const removeItem = (idx: number) => setItems(prev => prev.filter((_, i) => i !== idx))

  async function resolveCustomer(): Promise<CustomerLite | null> {
    if (mode === 'existing') {
      if (!picked) { setError('Escolha um cliente ou crie um novo.'); return null }
      return picked
    }
    const errs = validateCustomerDraft(draft)
    setDraftErrors(errs)
    if (Object.keys(errs).length) { setError('Corrija os dados do cliente.'); return null }
    const row = draftToRow(draft)
    const { data, error: err } = await supabase.from('customers').insert(row).select().single()
    if (!err && data) return data
    if (err?.code === '23505') {
      // Já existe cliente com este e-mail: usa o existente sem alterar os dados dele.
      const { data: existing } = await supabase.from('customers').select('*').eq('email', row.email).single()
      if (existing) return existing
    }
    setError(err?.message ?? 'Não foi possível criar o cliente.')
    return null
  }

  const handleSubmit = async () => {
    setError('')
    const validItems = items.filter(i => i.name.trim())
    if (validItems.length === 0) { setError('Adicione pelo menos um item.'); return }

    setSaving(true)
    const customer = await resolveCustomer()
    if (!customer) { setSaving(false); return }

    const { data, error: err } = await supabase.from('orders').insert({
      customer_id: customer.id,
      customer_name: customer.name,
      customer_email: customer.email,
      customer_phone: customer.phone,
      nif: customer.nif,
      shipping_address: {
        name: customer.name,
        address_line: customer.address_line,
        postal_code: customer.postal_code,
        city: customer.city,
        country: customer.country,
      },
      items: validItems,
      subtotal,
      shipping,
      discount: 0,
      total,
      notes: notes.trim() || null,
      status: 'received',
      payment_method: paymentMethod,
      payment_status: alreadyPaid ? 'paid' : 'pending',
      source: 'manual',
    }).select().single()

    if (err) { setError(err.message); setSaving(false); return }
    onCreated(data)
    // Por pagar por cartão, MB WAY ou transferência: mostra o link para enviar à cliente.
    if (!alreadyPaid && PAYABLE.includes(paymentMethod)) { setCreated(data); setSaving(false); return }
    onClose()
  }

  if (created) {
    return (
      <Modal title="Pedido criado" onClose={onClose} width={560}>
        <p style={{ fontSize: 13, color: 'var(--ink-soft)', lineHeight: 1.6, margin: '0 0 16px' }}>
          #{created.order_number} · {money(created.total)} · {created.customer_name}. A cliente já recebeu por e-mail o link para pagar;
          pode também enviá-lo por WhatsApp ou mensagem do Instagram.
        </p>
        <PaymentLink order={created} />
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 20 }}>
          <button onClick={onClose} style={primaryButton(true)}>Concluído</button>
        </div>
      </Modal>
    )
  }

  return (
    <Modal title="Novo pedido" onClose={onClose} width={680}>
      {/* Cliente */}
      <div style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <span style={{ ...labelStyle, marginBottom: 0 }}>Cliente</span>
          {!presetCustomer && (
            <div style={{ display: 'flex', gap: 6 }}>
              {(['existing', 'new'] as const).map(m => (
                <button key={m} onClick={() => setMode(m)} style={{
                  ...ghostButton, padding: '6px 14px', fontSize: 10,
                  background: mode === m ? 'var(--ink)' : 'transparent',
                  color: mode === m ? '#fff' : 'var(--ink-soft)',
                  borderColor: mode === m ? 'var(--ink)' : 'var(--rule)',
                }}>{m === 'existing' ? 'Existente' : 'Novo cliente'}</button>
              ))}
            </div>
          )}
        </div>

        {mode === 'existing' && picked && (
          <div style={{ ...cardStyle, padding: '14px 18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, border: '1px solid var(--rule)' }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 14, color: 'var(--ink)' }}>{picked.name}</div>
              <div style={{ fontSize: 11, color: 'var(--ink-mute)', marginTop: 2 }}>
                {[picked.email, picked.phone, picked.nif && `NIF ${picked.nif}`].filter(Boolean).join(' · ')}
              </div>
              <div style={{ fontSize: 11, color: 'var(--ink-mute)', marginTop: 2 }}>{formatAddress(picked) || 'Sem morada'}</div>
            </div>
            {!presetCustomer && (
              <button onClick={() => setPicked(null)} style={{ ...linkButton, fontSize: 10 }}>Trocar</button>
            )}
          </div>
        )}

        {mode === 'existing' && !picked && (
          <div>
            <input
              style={inputStyle}
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Pesquisar cliente por nome, e-mail, telefone ou NIF…"
              autoFocus
            />
            {matches.length > 0 && (
              <div style={{ border: '1px solid var(--rule)', borderTop: 'none', borderRadius: '0 0 4px 4px' }}>
                {matches.map(c => (
                  <button key={c.id} onClick={() => { setPicked(c); setQuery('') }} style={{
                    display: 'block', width: '100%', textAlign: 'left', padding: '10px 14px',
                    border: 'none', borderBottom: '1px solid var(--rule)', background: 'var(--paper)',
                    cursor: 'pointer', fontFamily: 'inherit',
                  }}>
                    <span style={{ fontSize: 13, color: 'var(--ink)' }}>{c.name}</span>
                    <span style={{ fontSize: 11, color: 'var(--ink-mute)', marginLeft: 8 }}>{c.email}</span>
                  </button>
                ))}
              </div>
            )}
            {query.trim() && matches.length === 0 && (
              <div style={{ fontSize: 12, color: 'var(--ink-mute)', padding: '10px 2px' }}>
                Nenhum cliente encontrado.{' '}
                <button onClick={() => { setMode('new'); setDraft(d => ({ ...d, [query.includes('@') ? 'email' : 'name']: query.trim() })) }}
                  style={{ ...linkButton, display: 'inline', color: 'var(--terracotta)' }}>Criar novo</button>
              </div>
            )}
          </div>
        )}

        {mode === 'new' && (
          <CustomerForm value={draft} onChange={setDraft} errors={draftErrors} showNotes={false} />
        )}
      </div>

      {/* Itens */}
      <div style={{ marginBottom: 12 }}>
        <label style={{ ...labelStyle, marginBottom: 8 }}>Itens</label>
        {items.map((item, idx) => (
          <div key={idx} style={{ display: 'grid', gridTemplateColumns: '36px 1fr 56px 84px 32px', gap: 8, marginBottom: 8, alignItems: 'center' }}>
            {item.img
              ? <img src={item.img} alt="" style={{ width: 36, height: 36, objectFit: 'cover', borderRadius: 4, background: 'var(--linen)' }} />
              : <span aria-hidden style={{ width: 36, height: 36, boxSizing: 'border-box', borderRadius: 4, border: '1px dashed var(--rule)' }} />}
            <input style={inputStyle} list="lp-admin-products" value={item.name} onChange={e => setItemName(idx, e.target.value)} placeholder="Produto da loja (sugere ao escrever) ou texto livre" />
            <input style={{ ...inputStyle, textAlign: 'center', padding: '10px 6px' }} type="number" min={1} value={item.qty} onChange={e => setItem(idx, 'qty', parseInt(e.target.value) || 1)} />
            <input style={{ ...inputStyle, textAlign: 'right' }} type="number" min={0} step={0.01} value={item.price || ''} onChange={e => setItem(idx, 'price', parseFloat(e.target.value) || 0)} placeholder="€" />
            <button onClick={() => removeItem(idx)} aria-label="Remover item" style={{ width: 32, height: 32, border: '1px solid var(--rule)', borderRadius: 4, background: 'transparent', cursor: 'pointer', color: 'var(--ink-mute)', fontSize: 16, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>×</button>
          </div>
        ))}
        <datalist id="lp-admin-products">
          {catalog.map(e => <option key={e.productId} value={e.name}>{money(e.price)}</option>)}
        </datalist>
        <button onClick={addItem} style={{ ...linkButton, padding: '4px 0' }}>+ Adicionar item</button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12, marginBottom: 16 }}>
        <Field label="Portes (€)">
          <input style={{ ...inputStyle, textAlign: 'right' }} type="number" min={0} step={0.01} value={shipping || ''} onChange={e => setShipping(parseFloat(e.target.value) || 0)} placeholder="0,00" />
        </Field>
        <Field label="Pagamento">
          <select style={selectStyle} value={paymentMethod} onChange={e => setPaymentMethod(e.target.value as PaymentMethod)}>
            {(['stripe', 'mbway', 'transfer', 'whatsapp', 'cash', 'manual'] as PaymentMethod[]).map(m => (
              <option key={m} value={m}>{m === 'stripe' ? 'Cartão (link Stripe)' : PAYMENT_METHOD_LABEL[m]}</option>
            ))}
          </select>
        </Field>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: 'var(--ink-soft)', paddingTop: 18, cursor: 'pointer' }}>
          <input type="checkbox" checked={alreadyPaid} onChange={e => setAlreadyPaid(e.target.checked)} />
          Já está pago
        </label>
      </div>

      {subtotal > 0 && (
        <div style={{ textAlign: 'right', fontFamily: 'var(--serif)', fontSize: 18, marginBottom: 12 }}>
          Total: {money(total)}
        </div>
      )}

      <div style={{ marginBottom: 20 }}>
        <Field label="Notas">
          <textarea style={{ ...inputStyle, resize: 'vertical', minHeight: 64 }} value={notes} onChange={e => setNotes(e.target.value)} placeholder="Observações, cor escolhida, personalização…" />
        </Field>
      </div>

      <div style={{ fontSize: 11, color: 'var(--ink-mute)', marginBottom: 16, lineHeight: 1.6 }}>
        O cliente recebe um e-mail "Pedido Recebido" ao criar o pedido
        {!alreadyPaid && PAYABLE.includes(paymentMethod)
          ? paymentMethod === 'stripe'
            ? ', com o link para ver os produtos e pagar com cartão. Fica "Pago" sozinho quando pagar.'
            : ', com o link onde estão os dados de pagamento e o botão "Já fiz o pagamento".'
          : '.'}
      </div>

      {error && <div style={{ fontSize: 12, color: 'var(--terracotta)', marginBottom: 12 }}>{error}</div>}

      <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
        <button onClick={onClose} style={ghostButton}>Cancelar</button>
        <button onClick={handleSubmit} disabled={saving} style={primaryButton(!saving)}>
          {saving ? 'A criar…' : 'Criar pedido'}
        </button>
      </div>
    </Modal>
  )
}

/* ─── Detalhe do pedido ─── */
const eventLabel = (e: OrderEvent) => {
  if (e.type === 'created') return 'Pedido criado'
  if (e.type === 'status') return `Estado: ${statusLabel(e.from_value ?? '')} → ${statusLabel(e.to_value ?? '')}`
  if (e.to_value === 'claimed') return 'Cliente avisou que já pagou'
  if (e.to_value?.startsWith('partial_refund:')) return `Reembolso parcial de ${money(Number(e.to_value.split(':')[1]))}`
  const p = (v: string | null) => (v ? PAYMENT_STATUS_LABEL[v as PaymentStatus] ?? v : '—')
  return `Pagamento: ${p(e.from_value)} → ${p(e.to_value)}`
}

function OrderDetail({
  order, onBack, onUpdate, onOpenCustomer,
}: {
  order: Order
  onBack: () => void
  onUpdate: (o: Order) => void
  onOpenCustomer?: (customerId: string) => void
}) {
  const isMobile = useIsMobile()
  const [pendingStatus, setPendingStatus] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [payBusy, setPayBusy] = useState(false)
  const [events, setEvents] = useState<OrderEvent[]>([])
  const [error, setError] = useState('')

  const loadEvents = () =>
    supabase.from('order_events').select('*').eq('order_id', order.id).order('created_at')
      .then(({ data }) => { if (data) setEvents(data) })

  useEffect(() => { loadEvents() }, [order.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const displayStatus = pendingStatus ?? order.status
  const isDirty = pendingStatus !== null && pendingStatus !== order.status

  const handleSave = async () => {
    if (!pendingStatus) return
    setSaving(true)
    const { data, error: err } = await supabase.from('orders').update({ status: pendingStatus }).eq('id', order.id).select().single()
    if (err) setError(err.message)
    if (data) { onUpdate(data); loadEvents() }
    setPendingStatus(null)
    setSaving(false)
  }

  const setPayment = async (payment_status: PaymentStatus) => {
    setPayBusy(true)
    setError('')
    const { data, error: err } = await supabase.from('orders').update({ payment_status }).eq('id', order.id).select().single()
    if (err) setError(err.message)
    if (data) { onUpdate(data); loadEvents() }
    setPayBusy(false)
  }

  const address = formatAddress(order.shipping_address)
  const rows = ([
    ['E-mail', order.customer_email],
    order.customer_phone ? ['Telefone', order.customer_phone] : null,
    order.nif ? ['NIF', order.nif] : null,
    address ? ['Morada', address] : null,
    formatShipping(order.shipping_address) ? ['Envio', formatShipping(order.shipping_address)] : null,
    order.notes ? ['Notas', order.notes] : null,
  ].filter(Boolean) as string[][])

  return (
    <div>
      <button onClick={onBack} style={{ ...linkButton, marginBottom: 24 }}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M19 12H5M5 12l7-7M5 12l7 7"/></svg>
        Todos os pedidos
      </button>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12, marginBottom: 28 }}>
        <div>
          <div className="serif" style={{ fontSize: 24, fontWeight: 400 }}>{order.customer_name}</div>
          <div style={{ fontSize: 12, color: 'var(--ink-mute)', marginTop: 4 }}>
            #{order.order_number} · {order.source === 'site' ? 'Loja online' : 'Criado no admin'}
          </div>
          {order.customer_id && onOpenCustomer && (
            <button onClick={() => onOpenCustomer(order.customer_id!)} style={{ ...linkButton, marginTop: 8, color: 'var(--terracotta)', fontSize: 10 }}>
              Ver ficha do cliente →
            </button>
          )}
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontFamily: 'var(--serif)', fontSize: 22 }}>{money(order.total)}</div>
          <div style={{ fontSize: 11, color: 'var(--ink-mute)', marginTop: 2 }}>{formatDate(order.created_at, true)}</div>
        </div>
      </div>

      <div style={{ ...cardStyle, marginBottom: 20 }}>
        <div style={{ ...cardTitleStyle, marginBottom: 16 }}>Estado do pedido</div>
        <Timeline status={displayStatus} onAdvance={s => setPendingStatus(s)} />
        {isDirty && (
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, flexWrap: 'wrap' }}>
            <button onClick={() => setPendingStatus(null)} style={ghostButton}>Desfazer</button>
            <button onClick={handleSave} disabled={saving} style={primaryButton(!saving)}>
              {saving ? 'A guardar…' : 'Guardar estado'}
            </button>
          </div>
        )}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: 16, marginBottom: 16 }}>
        <div style={cardStyle}>
          <div style={cardTitleStyle}>Cliente</div>
          {rows.map(([label, val]) => (
            <div key={label} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '7px 0', borderBottom: '1px solid var(--rule)', fontSize: 12 }}>
              <span style={{ color: 'var(--ink-mute)' }}>{label}</span>
              <span style={{ color: 'var(--ink)', textAlign: 'right', maxWidth: '65%', wordBreak: 'break-word' }}>{val}</span>
            </div>
          ))}
        </div>

        <div style={cardStyle}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <div style={{ ...cardTitleStyle, marginBottom: 0 }}>Pagamento</div>
            <Badge tone={paymentTone(order.payment_status)}>{PAYMENT_STATUS_LABEL[order.payment_status]}</Badge>
          </div>
          {([
            ['Método', PAYMENT_METHOD_LABEL[order.payment_method] ?? order.payment_method],
            order.payment_claimed_at ? ['Cliente diz que pagou', formatDate(order.payment_claimed_at, true)] : null,
            order.paid_at ? ['Pago em', formatDate(order.paid_at, true)] : null,
            order.refunded_amount ? ['Reembolsado', money(order.refunded_amount)] : null,
            order.coupon_code ? ['Cupão', order.coupon_code] : null,
          ].filter(Boolean) as string[][]).map(([label, val]) => (
            <div key={label} style={{ display: 'flex', justifyContent: 'space-between', padding: '7px 0', borderBottom: '1px solid var(--rule)', fontSize: 12 }}>
              <span style={{ color: 'var(--ink-mute)' }}>{label}</span>
              <span style={{ color: 'var(--ink)' }}>{val}</span>
            </div>
          ))}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 14 }}>
            {order.payment_status !== 'paid' && (
              <button onClick={() => setPayment('paid')} disabled={payBusy} style={primaryButton(!payBusy)}>Marcar como pago</button>
            )}
            {order.payment_status === 'paid' && (
              <button onClick={() => setPayment('pending')} disabled={payBusy} style={ghostButton}>Voltar a por pagar</button>
            )}
            {order.payment_status === 'pending' && (
              <button onClick={() => setPayment('cancelled')} disabled={payBusy} style={ghostButton}>Cancelar</button>
            )}
            {order.payment_status === 'paid' && order.payment_method === 'stripe' && (
              <span style={{ fontSize: 11, color: 'var(--ink-mute)', alignSelf: 'center' }}>Reembolsos fazem-se no painel do Stripe.</span>
            )}
          </div>
          {order.payment_status === 'pending' && PAYABLE.includes(order.payment_method) && (
            <div style={{ marginTop: 14 }}><PaymentLink order={order} /></div>
          )}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: 16 }}>
        <div style={cardStyle}>
          <div style={cardTitleStyle}>Itens</div>
          {order.price_check === 'review' && (
            <div style={{ fontSize: 11, color: 'var(--terracotta)', marginBottom: 8 }}>
              Há itens personalizados: confira os preços antes de produzir.
            </div>
          )}
          {order.items.map((item, i) => (
            <div key={i} style={{ padding: '7px 0', borderBottom: '1px solid var(--rule)', fontSize: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                <span style={{ color: 'var(--ink)' }}>
                  {item.qty}× {item.name}
                  {item.priceCheck && <span style={{ marginLeft: 6, fontSize: 10, color: 'var(--terracotta)' }}>conferir preço</span>}
                </span>
                <span style={{ color: 'var(--ink-mute)', flexShrink: 0 }}>{money(item.qty * (item.unitPrice ?? item.price))}</span>
              </div>
              {item.note && <div style={{ color: 'var(--ink-mute)', fontSize: 11, marginTop: 3, whiteSpace: 'pre-wrap' }}>{item.note}</div>}
              {item.previewUrl?.startsWith('http') && (
                <a href={item.previewUrl} target="_blank" rel="noreferrer" style={{ fontSize: 11, color: 'var(--terracotta)' }}>Ver preview</a>
              )}
            </div>
          ))}
          {([
            order.subtotal != null && Number(order.subtotal) !== Number(order.total) ? ['Subtotal', money(order.subtotal)] : null,
            Number(order.discount) > 0 ? ['Desconto', `−${money(order.discount)}`] : null,
            Number(order.shipping) > 0 ? ['Portes', money(order.shipping)] : null,
          ].filter(Boolean) as string[][]).map(([label, val]) => (
            <div key={label} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0 0', fontSize: 12, color: 'var(--ink-mute)' }}>
              <span>{label}</span><span>{val}</span>
            </div>
          ))}
          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0 0', fontSize: 13 }}>
            <span style={{ color: 'var(--ink-mute)' }}>Total</span>
            <span style={{ fontFamily: 'var(--serif)', fontSize: 16 }}>{money(order.total)}</span>
          </div>
        </div>

        <div style={cardStyle}>
          <div style={cardTitleStyle}>Histórico</div>
          {events.length === 0 && <div style={{ fontSize: 12, color: 'var(--ink-mute)' }}>Sem registos (pedido anterior ao histórico).</div>}
          {events.map(e => (
            <div key={e.id} style={{ padding: '7px 0', borderBottom: '1px solid var(--rule)', fontSize: 12 }}>
              <div style={{ color: 'var(--ink)' }}>{eventLabel(e)}</div>
              <div style={{ color: 'var(--ink-mute)', fontSize: 11, marginTop: 2 }}>
                {formatDate(e.created_at, true)}{e.by_email ? ` · ${e.by_email}` : ' · sistema'}
              </div>
            </div>
          ))}
        </div>
      </div>

      {error && <div style={{ fontSize: 12, color: 'var(--terracotta)', marginTop: 12 }}>{error}</div>}
    </div>
  )
}

/* ─── Lista de pedidos ─── */
type PayFilter = 'all' | 'pending' | 'paid'
type ShipFilter = 'all' | 'not_shipped' | 'shipped' | 'delivered' | 'not_delivered'

const SHIPPED = new Set(['shipped', 'delivered'])
const matchesPay = (o: Order, f: PayFilter) => f === 'all' || o.payment_status === f
const matchesShip = (o: Order, f: ShipFilter) =>
  f === 'all' ||
  (f === 'shipped' && SHIPPED.has(o.status)) ||
  (f === 'not_shipped' && !SHIPPED.has(o.status)) ||
  (f === 'delivered' && o.status === 'delivered') ||
  (f === 'not_delivered' && o.status !== 'delivered')

function FilterChip({ active, label, count, onClick }: { active: boolean; label: string; count: number; onClick: () => void }) {
  return (
    <button onClick={onClick} aria-pressed={active} style={{
      ...ghostButton, padding: '7px 14px', fontSize: 10,
      background: active ? 'var(--ink)' : 'transparent',
      color: active ? '#fff' : 'var(--ink-soft)',
      borderColor: active ? 'var(--ink)' : 'var(--rule)',
    }}>{label} · {count}</button>
  )
}

export function OrdersAdmin({
  initialOrderId, onInitialConsumed, onOpenCustomer,
}: {
  initialOrderId?: string | null
  onInitialConsumed?: () => void
  onOpenCustomer?: (customerId: string) => void
}) {
  const isMobile = useIsMobile()
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [payFilter, setPayFilter] = useState<PayFilter>('all')
  const [shipFilter, setShipFilter] = useState<ShipFilter>('all')
  const [view, setView] = useState<'list' | 'kanban'>(() => {
    try { return localStorage.getItem('lp_admin_orders_view') === 'kanban' ? 'kanban' : 'list' } catch { return 'list' }
  })
  const changeView = (v: 'list' | 'kanban') => {
    setView(v)
    try { localStorage.setItem('lp_admin_orders_view', v) } catch { /* sem storage */ }
  }
  const [selected, setSelected] = useState<Order | null>(null)
  const [showAdd, setShowAdd] = useState(false)

  useEffect(() => {
    supabase.from('orders').select('*').order('created_at', { ascending: false }).then(({ data }) => {
      if (data) setOrders(data)
      setLoading(false)
    })
  }, [])

  useEffect(() => {
    if (!initialOrderId || loading) return
    const o = orders.find(x => x.id === initialOrderId)
    if (o) setSelected(o)
    onInitialConsumed?.()
  }, [initialOrderId, loading]) // eslint-disable-line react-hooks/exhaustive-deps

  // Cada grupo conta dentro do filtro do outro grupo (ex.: Pagos + Por enviar).
  const payCounts = useMemo(() => {
    const base = orders.filter(o => matchesShip(o, shipFilter))
    return Object.fromEntries((['all', 'pending', 'paid'] as PayFilter[]).map(k => [k, base.filter(o => matchesPay(o, k)).length])) as Record<PayFilter, number>
  }, [orders, shipFilter])
  const shipCounts = useMemo(() => {
    const base = orders.filter(o => matchesPay(o, payFilter))
    return Object.fromEntries((['all', 'not_shipped', 'shipped', 'delivered', 'not_delivered'] as ShipFilter[]).map(k => [k, base.filter(o => matchesShip(o, k)).length])) as Record<ShipFilter, number>
  }, [orders, payFilter])

  const filtered = orders.filter(o => {
    if (view === 'list' && (!matchesPay(o, payFilter) || !matchesShip(o, shipFilter))) return false
    const q = search.trim().toLowerCase()
    return !q || o.customer_name.toLowerCase().includes(q)
      || o.customer_email.toLowerCase().includes(q)
      || o.order_number.toLowerCase().includes(q)
      || (o.customer_phone ?? '').includes(q)
      || (o.nif ?? '').includes(q)
  })

  if (selected) {
    return (
      <OrderDetail
        order={selected}
        onBack={() => setSelected(null)}
        onOpenCustomer={onOpenCustomer}
        onUpdate={updated => {
          setSelected(updated)
          setOrders(prev => prev.map(o => o.id === updated.id ? updated : o))
        }}
      />
    )
  }

  return (
    <div>
      <div style={{ display: 'flex', gap: 12, marginBottom: 16, alignItems: 'center', flexWrap: isMobile ? 'wrap' : 'nowrap' }}>
        <div style={{ flex: 1, position: 'relative', minWidth: 220 }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--ink-mute)', pointerEvents: 'none' }}>
            <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
          </svg>
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Pesquisar por nome, e-mail, nº pedido, telefone ou NIF…"
            style={{ ...inputStyle, padding: '11px 14px 11px 40px', borderRadius: 8 }}
          />
        </div>
        <div role="group" aria-label="Visualização" style={{ display: 'flex', border: '1px solid var(--rule)', borderRadius: 8, overflow: 'hidden', flexShrink: 0 }}>
          {(['list', 'kanban'] as const).map(v => (
            <button key={v} onClick={() => changeView(v)} aria-pressed={view === v} style={{
              padding: '10px 16px', border: 'none', cursor: 'pointer', fontFamily: 'inherit',
              fontSize: 10, letterSpacing: '0.16em', textTransform: 'uppercase',
              background: view === v ? 'var(--ink)' : 'var(--paper)', color: view === v ? '#fff' : 'var(--ink-soft)',
            }}>{v === 'list' ? 'Lista' : 'Kanban'}</button>
          ))}
        </div>
        <button onClick={() => setShowAdd(true)} style={{ ...primaryButton(), borderRadius: 8 }}>+ Novo pedido</button>
      </div>

      {view === 'list' && <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 20 }}>
        {([
          ['Pagamento', [['all', 'Todos'], ['pending', 'Por pagar'], ['paid', 'Pagos']], payFilter, setPayFilter, payCounts],
          ['Envio', [['all', 'Todos'], ['not_shipped', 'Por enviar'], ['shipped', 'Enviados'], ['delivered', 'Entregues'], ['not_delivered', 'Não entregues']], shipFilter, setShipFilter, shipCounts],
        ] as [string, [string, string][], string, (k: never) => void, Record<string, number>][]).map(([groupLabel, options, active, setActive, groupCounts]) => (
          <div key={groupLabel} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <span style={{ ...labelStyle, marginBottom: 0, width: isMobile ? '100%' : 84 }}>{groupLabel}</span>
            {options.map(([k, label]) => (
              <FilterChip key={k} active={active === k} label={label} count={groupCounts[k]} onClick={() => setActive(k as never)} />
            ))}
          </div>
        ))}
      </div>}

      {loading ? (
        <div style={{ color: 'var(--ink-mute)', fontSize: 13, padding: '40px 0' }}>A carregar…</div>
      ) : view === 'kanban' ? (
        <OrdersKanban
          orders={filtered}
          onOpen={setSelected}
          onUpdated={o => setOrders(prev => prev.map(x => x.id === o.id ? o : x))}
        />
      ) : filtered.length === 0 ? (
        <div style={{ color: 'var(--ink-mute)', fontSize: 13, padding: '40px 0', textAlign: 'center' }}>
          {search || payFilter !== 'all' || shipFilter !== 'all' ? 'Nenhum pedido encontrado.' : 'Nenhum pedido ainda.'}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {filtered.map(order => (
            <button
              key={order.id}
              onClick={() => setSelected(order)}
              style={{
                display: 'flex', alignItems: isMobile ? 'flex-start' : 'center', justifyContent: 'space-between',
                flexDirection: isMobile ? 'column' : 'row', gap: isMobile ? 10 : 16,
                padding: '16px 20px', background: 'var(--paper)', borderRadius: 8,
                border: '1px solid var(--rule)', cursor: 'pointer', textAlign: 'left',
                boxShadow: '0 1px 3px rgba(43,39,34,0.05)', transition: 'box-shadow 160ms',
                fontFamily: 'inherit', width: '100%',
              }}
              onMouseEnter={e => (e.currentTarget.style.boxShadow = '0 4px 16px rgba(43,39,34,0.10)')}
              onMouseLeave={e => (e.currentTarget.style.boxShadow = '0 1px 3px rgba(43,39,34,0.05)')}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0, maxWidth: '100%' }}>
                <span style={{ fontSize: 14, color: 'var(--ink)', fontWeight: 500 }}>{order.customer_name}</span>
                <span style={{ fontSize: 11, color: 'var(--ink-mute)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  #{order.order_number} · {formatDate(order.created_at)} · {order.customer_email}
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0, flexWrap: 'wrap' }}>
                <span style={{ fontFamily: 'var(--serif)', fontSize: 16, color: 'var(--ink)' }}>{money(order.total)}</span>
                <Badge tone={paymentTone(order.payment_status)}>{PAYMENT_STATUS_LABEL[order.payment_status]}</Badge>
                {order.payment_status === 'pending' && order.payment_claimed_at && <Badge tone="ok">Cliente diz que pagou</Badge>}
                <Badge tone={statusTone(order.status)}>{statusLabel(order.status)}</Badge>
                {!isMobile && <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--ink-mute)" strokeWidth="1.8"><path d="M9 18l6-6-6-6"/></svg>}
              </div>
            </button>
          ))}
        </div>
      )}

      {showAdd && (
        <AddOrderModal
          onClose={() => setShowAdd(false)}
          onCreated={order => setOrders(prev => [order, ...prev])}
        />
      )}
    </div>
  )
}
