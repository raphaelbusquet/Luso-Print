// Webhook do Stripe: marca a encomenda como paga quando o Checkout conclui e avisa a loja;
// charge.refunded marca reembolso (total → payment_status 'refunded'; parcial → só refunded_amount).
// O e-mail "Pagamento confirmado" ao cliente sai do gatilho order-status-changed (notify-order-status).
// verify_jwt = false (config.toml) — a autenticidade vem da assinatura Stripe-Signature.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { notifyShop, type ShopOrder } from '../_shared/shop-notify.ts'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const WEBHOOK_SECRET = Deno.env.get('STRIPE_WEBHOOK_SECRET') ?? ''
const TOLERANCE_S = 300

const enc = new TextEncoder()

function timingSafeEqual(a: string, b: string) {
  if (a.length !== b.length) return false
  let r = 0
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return r === 0
}

async function verify(payload: string, header: string | null): Promise<boolean> {
  if (!header || !WEBHOOK_SECRET) return false
  const parts = Object.fromEntries(
    header.split(',').map(p => p.split('=') as [string, string]).filter(([k]) => k === 't'),
  )
  const signatures = header.split(',').filter(p => p.startsWith('v1=')).map(p => p.slice(3))
  const t = Number(parts.t)
  if (!t || Math.abs(Date.now() / 1000 - t) > TOLERANCE_S || signatures.length === 0) return false
  const key = await crypto.subtle.importKey('raw', enc.encode(WEBHOOK_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const mac = await crypto.subtle.sign('HMAC', key, enc.encode(`${t}.${payload}`))
  const expected = [...new Uint8Array(mac)].map(b => b.toString(16).padStart(2, '0')).join('')
  return signatures.some(s => timingSafeEqual(s, expected))
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('method', { status: 405 })
  const payload = await req.text()
  if (!(await verify(payload, req.headers.get('stripe-signature')))) {
    return new Response('invalid signature', { status: 400 })
  }

  const event = JSON.parse(payload)
  if (event.type === 'charge.refunded') return handleRefund(event.data?.object)
  const session = event?.data?.object
  const paid =
    (event.type === 'checkout.session.completed' && session?.payment_status === 'paid') ||
    event.type === 'checkout.session.async_payment_succeeded'

  if (!paid) return new Response(JSON.stringify({ received: true, ignored: event.type }), { status: 200 })

  const orderId = session?.metadata?.order_id ?? session?.client_reference_id
  if (!orderId) return new Response('sem order_id', { status: 200 })

  const db = createClient(SUPABASE_URL, SERVICE_KEY)
  const { data: order } = await db.from('orders').select('id,total,payment_status').eq('id', orderId).maybeSingle()
  if (!order) return new Response('encomenda não encontrada', { status: 200 })
  if (order.payment_status === 'paid') return new Response(JSON.stringify({ received: true, already: true }), { status: 200 })

  const expectedCents = Math.round(Number(order.total) * 100)
  if (session.amount_total !== expectedCents || session.currency !== 'eur') {
    console.error('valor diferente', { orderId, expectedCents, got: session.amount_total, currency: session.currency })
    return new Response('valor diferente', { status: 200 })
  }

  const { data: updated, error } = await db.from('orders')
    .update({
      payment_status: 'paid', payment_method: 'stripe', stripe_session_id: session.id,
      ...(typeof session.payment_intent === 'string' ? { stripe_payment_intent: session.payment_intent } : {}),
    })
    .eq('id', orderId).neq('payment_status', 'paid')
    .select()
  if (error) {
    console.error(error)
    return new Response('erro', { status: 500 }) // Stripe volta a tentar
  }
  // Só quem mudou o estado avisa (o Stripe pode repetir o evento).
  if (updated?.length) {
    await db.from('order_events').update({ by_email: 'Stripe' })
      .eq('order_id', orderId).eq('type', 'payment').eq('to_value', 'paid').is('by_email', null)
    await notifyShop(updated[0] as ShopOrder, 'paid')
  }
  return new Response(JSON.stringify({ received: true }), { status: 200 })
})

type Charge = {
  id: string; amount: number; amount_refunded: number; refunded: boolean; currency: string
  payment_intent?: string | { id: string } | null; metadata?: Record<string, string>
}

async function handleRefund(charge: Charge | undefined): Promise<Response> {
  if (!charge) return new Response('sem charge', { status: 200 })
  const db = createClient(SUPABASE_URL, SERVICE_KEY)
  const pi = typeof charge.payment_intent === 'string' ? charge.payment_intent : charge.payment_intent?.id
  let order: Record<string, unknown> | null = null
  if (pi) order = (await db.from('orders').select('*').eq('stripe_payment_intent', pi).maybeSingle()).data
  if (!order && charge.metadata?.order_id) order = (await db.from('orders').select('*').eq('id', charge.metadata.order_id).maybeSingle()).data
  if (!order) return new Response(JSON.stringify({ received: true, ignored: 'encomenda não encontrada' }), { status: 200 })

  const refunded = Math.round(charge.amount_refunded) / 100
  const full = charge.refunded === true || charge.amount_refunded >= charge.amount
  if (Number(order.refunded_amount ?? 0) === refunded && (!full || order.payment_status === 'refunded')) {
    return new Response(JSON.stringify({ received: true, already: true }), { status: 200 })
  }

  const { data: updated, error } = await db.from('orders')
    .update({
      refunded_amount: refunded,
      ...(full ? { payment_status: 'refunded' } : {}),
      ...(pi && !order.stripe_payment_intent ? { stripe_payment_intent: pi } : {}),
    })
    .eq('id', order.id as string).select()
  if (error || !updated?.length) {
    console.error('reembolso', error)
    return new Response('erro', { status: 500 }) // Stripe volta a tentar
  }

  if (full) {
    await db.from('order_events').update({ by_email: 'Stripe' })
      .eq('order_id', order.id as string).eq('type', 'payment').eq('to_value', 'refunded').is('by_email', null)
  } else {
    await db.from('order_events').insert({
      order_id: order.id, type: 'payment', from_value: order.payment_status as string,
      to_value: `partial_refund:${refunded.toFixed(2)}`, by_email: 'Stripe',
    })
  }
  await notifyShop(updated[0] as ShopOrder, 'refunded', { refunded, full })
  return new Response(JSON.stringify({ received: true, refunded, full }), { status: 200 })
}
