import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import type { CartItem } from '../context/CartContext'
import type { Quote } from '../../supabase/functions/_shared/pricing'

export type { Quote }
export type PaymentMethod = 'stripe' | 'mbway' | 'transfer'

export type CheckoutConfig = {
  enabled: boolean
  methods: PaymentMethod[]
  countries: { name: string; customs: boolean }[]
  freeOver: number | null // portes grátis em Portugal Continental a partir deste valor
}

export type CheckoutCustomer = {
  name: string; email: string; phone: string; nif: string
  address_line: string; postal_code: string; city: string; country: string
}

export type PaymentInstructions =
  | { method: 'mbway'; phone: string; amount: number; reference: string }
  | { method: 'transfer'; iban: string; holder: string; amount: number; reference: string }
  | { method: string; amount: number; reference: string }

export type PublicOrder = {
  order_number: string
  created_at: string
  customer_name: string
  status: string
  payment_method: string
  payment_status: 'pending' | 'paid' | 'refunded' | 'cancelled'
  paid_at: string | null
  payment_claimed_at: string | null
  items: { name: string; qty: number; unitPrice: number; note?: string; img?: string }[]
  subtotal: number
  discount: number
  shipping: number
  total: number
  shipping_address: { name?: string; address_line?: string; postal_code?: string; city?: string; country?: string } | null
  instructions: PaymentInstructions | null
}

export class CheckoutError extends Error {
  code: string
  constructor(message: string, code = 'error') { super(message); this.code = code }
}

async function call<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke('checkout', { body })
  if (error) {
    let message = 'Não foi possível contactar o servidor. Tente novamente.'
    let code = 'network'
    const ctx = (error as { context?: Response }).context
    if (ctx && typeof ctx.json === 'function') {
      try { const j = await ctx.json(); message = j.message ?? message; code = j.error ?? code } catch { /* corpo não é JSON */ }
    }
    throw new CheckoutError(message, code)
  }
  return data as T
}

// Só o necessário vai para o servidor (ele recalcula o preço).
const toLines = (items: CartItem[]) => items.map(i => ({
  productId: i.productId, name: i.name, price: i.regularPrice ?? i.price, qty: i.qty, note: i.note,
  size: i.size, mono: i.mono, letraColorName: i.letraColorName, nomeColorName: i.nomeColorName,
  previewUrl: i.previewUrl, img: i.img,
}))

export const getCheckoutConfig = () => call<CheckoutConfig>({ action: 'config' })

export const quoteCheckout = (items: CartItem[], coupon: string | null, destination: { country: string; postal_code: string }) =>
  call<{ quote: Quote; coupon: { code: string; valid: boolean } | null; methods: PaymentMethod[] }>({
    action: 'quote', items: toLines(items), coupon, customer: destination,
  })

export const createOrder = (p: {
  items: CartItem[]; coupon: string | null; customer: CheckoutCustomer; payment_method: PaymentMethod
  notes: string; marketing_opt_in: boolean; accept_terms: boolean
}) => call<{ token: string; order_number: string; total: number; redirect: string | null }>({
  action: 'create', ...p, items: toLines(p.items),
})

export const getOrderStatus = (token: string) =>
  call<{ order: PublicOrder; can_pay_online: boolean }>({ action: 'status', token })

export const claimPayment = (token: string) => call<{ order: PublicOrder }>({ action: 'claim', token })

export const payOrderOnline = (token: string) => call<{ redirect: string }>({ action: 'pay', token })

// Config partilhada entre o cesto e a página de checkout (um pedido por visita).
let configPromise: Promise<CheckoutConfig> | null = null
export function useCheckoutConfig() {
  const [config, setConfig] = useState<CheckoutConfig | null>(null)
  useEffect(() => {
    let alive = true
    configPromise ??= getCheckoutConfig().catch(() => ({ enabled: false, methods: [], countries: [], freeOver: null }))
    configPromise.then(c => { if (alive) setConfig(c) })
    return () => { alive = false }
  }, [])
  return config
}

export const euro = (n: number) => `€${n.toFixed(2).replace('.', ',')}`
