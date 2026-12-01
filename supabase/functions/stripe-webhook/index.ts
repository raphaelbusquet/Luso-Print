// Webhook do Stripe: marca a encomenda como paga quando o Checkout conclui e avisa a loja.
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
    .update({ payment_status: 'paid', payment_method: 'stripe', stripe_session_id: session.id })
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
