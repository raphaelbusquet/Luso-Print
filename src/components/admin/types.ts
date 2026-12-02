export type OrderItem = {
  name: string
  qty: number
  price: number
  unitPrice?: number   // preço cobrado (depois da promoção)
  priceCheck?: boolean // preço não confirmado pelo catálogo
  note?: string
  productId?: string
  size?: number
  letraColorName?: string
  nomeColorName?: string
  previewUrl?: string
  img?: string         // foto da loja (/assets/…)
}

export type ShippingAddress = {
  name?: string
  address_line?: string | null
  postal_code?: string | null
  city?: string | null
  country?: string | null
  // Preenchidos pelo checkout do site (tabela de portes CTT)
  zone?: string | null
  service?: string | null
  weight_kg?: string | null
  customs?: string | null
}

// "CTT Para Amanhã · Madeira · 0,8 kg · alfândega"
export function formatShipping(a: ShippingAddress | null | undefined): string {
  if (!a?.zone) return ''
  const kg = a.weight_kg ? `${Number(a.weight_kg).toLocaleString('pt-PT', { maximumFractionDigits: 2 })} kg (estimado)` : ''
  const service = a.service && a.service !== 'Grátis' ? `CTT ${a.service}` : 'CTT (portes grátis)'
  return [service, a.zone, kg, a.customs ? 'declaração aduaneira' : ''].filter(Boolean).join(' · ')
}

export type PaymentMethod = 'stripe' | 'mbway' | 'transfer' | 'whatsapp' | 'cash' | 'manual'
export type PaymentStatus = 'pending' | 'paid' | 'refunded' | 'cancelled'

export type Order = {
  id: string
  order_number: string
  customer_id: string | null
  customer_name: string
  customer_email: string
  customer_phone?: string | null
  shipping_address?: ShippingAddress | null
  nif?: string | null
  items: OrderItem[]
  subtotal?: number | null
  discount: number
  shipping: number
  coupon_code?: string | null
  total: number
  notes?: string | null
  status: string
  payment_method: PaymentMethod
  payment_status: PaymentStatus
  paid_at?: string | null
  payment_claimed_at?: string | null  // cliente carregou em "Já fiz o pagamento"
  refunded_amount?: number | null     // valor devolvido (reembolsos do Stripe)
  source: 'site' | 'manual'
  price_check?: string | null
  kanban_rank?: number | null  // posição no Kanban (menor = mais acima)
  public_token?: string        // link público da encomenda (/encomenda/<token>)
  created_at: string
}

export type Customer = {
  id: string
  name: string
  email: string
  phone: string | null
  nif: string | null
  address_line: string | null
  postal_code: string | null
  city: string | null
  country: string
  notes: string | null
  created_at: string
  updated_at: string
}

export type CustomerWithStats = Customer & {
  orders_count: number
  total_paid: number
  last_order_at: string | null
}

export type OrderEvent = {
  id: number
  order_id: string
  type: 'created' | 'status' | 'payment'
  from_value: string | null
  to_value: string | null
  by_email: string | null
  created_at: string
}

export const ORDER_STEPS = [
  { id: 'received',  label: 'Pedido Recebido' },
  { id: 'processed', label: 'Pedido Processado' },
  { id: 'preparing', label: 'Em Preparação' },
  { id: 'shipped',   label: 'Enviado' },
  { id: 'delivered', label: 'Entregue' },
]

export const statusLabel = (s: string) => ORDER_STEPS.find(st => st.id === s)?.label ?? s

export const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = {
  stripe: 'Cartão (Stripe)',
  mbway: 'MB WAY',
  transfer: 'Transferência',
  whatsapp: 'WhatsApp',
  cash: 'Numerário',
  manual: 'Outro',
}

export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  pending: 'Por pagar',
  paid: 'Pago',
  refunded: 'Reembolsado',
  cancelled: 'Cancelado',
}

export const money = (v: number | string | null | undefined) => `€${Number(v ?? 0).toFixed(2)}`

export const formatDate = (iso: string | null | undefined, withTime = false) =>
  iso
    ? new Date(iso).toLocaleString('pt-PT', withTime
        ? { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }
        : { day: '2-digit', month: '2-digit', year: 'numeric' })
    : '—'

export function formatAddress(a: ShippingAddress | null | undefined): string {
  if (!a) return ''
  return [a.address_line, [a.postal_code, a.city].filter(Boolean).join(' '), a.country]
    .filter(s => s && String(s).trim())
    .join(', ')
}
