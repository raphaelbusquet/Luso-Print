// Webhook do Resend (contact.updated / contact.deleted) → estado na tabela `newsletter`.
// Assim, quem cancela pelo link do e-mail fica "unsubscribed" também no admin.
// verify_jwt = false (config.toml); autenticado pela assinatura Svix.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const SECRET = Deno.env.get('RESEND_WEBHOOK_SECRET') ?? ''
const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const TOLERANCE_S = 300

function b64ToBytes(b64: string) {
  const bin = atob(b64)
  return Uint8Array.from(bin, c => c.charCodeAt(0))
}

function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false
  let r = 0
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return r === 0
}

// Svix: HMAC-SHA256 de "{id}.{timestamp}.{corpo}" com a chave base64 do whsec_.
async function verify(req: Request, body: string) {
  const id = req.headers.get('svix-id')
  const ts = req.headers.get('svix-timestamp')
  const sigHeader = req.headers.get('svix-signature')
  if (!SECRET || !id || !ts || !sigHeader) return false
  if (Math.abs(Date.now() / 1000 - Number(ts)) > TOLERANCE_S) return false
  const key = await crypto.subtle.importKey(
    'raw', b64ToBytes(SECRET.replace(/^whsec_/, '')), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'],
  )
  const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${id}.${ts}.${body}`))
  const expected = btoa(String.fromCharCode(...new Uint8Array(mac)))
  return sigHeader.split(' ').some(s => {
    const [version, sig] = s.split(',')
    return version === 'v1' && !!sig && safeEqual(sig, expected)
  })
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('method', { status: 405 })
  const body = await req.text()
  if (!(await verify(req, body))) return new Response('invalid signature', { status: 400 })

  const event = JSON.parse(body) as { type: string; data?: { email?: string; unsubscribed?: boolean } }
  const email = event.data?.email?.trim().toLowerCase()
  if (!email) return new Response('ok', { status: 200 })

  let status: 'subscribed' | 'unsubscribed' | null = null
  if (event.type === 'contact.deleted') status = 'unsubscribed'
  else if (event.type === 'contact.updated' || event.type === 'contact.created') {
    status = event.data?.unsubscribed ? 'unsubscribed' : null
    // Só descadastra a partir do Resend. Voltar a subscrever exige novo consentimento no site.
  }
  if (!status) return new Response('ok', { status: 200 })

  const db = createClient(SUPABASE_URL, SERVICE_KEY)
  const { error } = await db.from('newsletter').update({ status }).eq('email', email).neq('status', status)
  if (error) {
    console.error(error)
    return new Response('erro', { status: 500 })
  }
  return new Response(JSON.stringify({ received: true }), { status: 200 })
})
