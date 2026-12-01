// Database Webhook (insert/update em `newsletter`) → contato no Resend.
// Contatos no Resend são globais; o flag `unsubscribed` vale para todos os Broadcasts.
// Se RESEND_SEGMENT_ID estiver definido, novos contatos entram nesse segmento.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { isServiceRoleRequest, unauthorized } from '../_shared/auth.ts'

// Gerir contactos exige uma chave com "Full access"; a RESEND_API_KEY do site só envia e-mails.
const RESEND_API_KEY = Deno.env.get('RESEND_CONTACTS_API_KEY') || Deno.env.get('RESEND_API_KEY')!
const SEGMENT_ID = Deno.env.get('RESEND_SEGMENT_ID') ?? ''
const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

type Row = { id: string; email: string; status: string; resend_contact_id: string | null; customer_id: string | null }

// O Resend limita a ~10 pedidos/s: em 429 espera um pouco e tenta de novo (importações em lote).
async function resend(path: string, method: string, body: unknown): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(`https://api.resend.com${path}`, {
      method,
      headers: { Authorization: `Bearer ${RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    if (res.status !== 429 || attempt >= 4) return res
    await new Promise(r => setTimeout(r, 1000 + Math.random() * 1500 * (attempt + 1)))
  }
}

Deno.serve(async (req) => {
  if (!isServiceRoleRequest(req)) return unauthorized()
  const { record, old_record } = await req.json() as { record?: Row; old_record?: Row | null }
  if (!record) return new Response('ok', { status: 200 })

  // Evita ciclo: só sincroniza em insert, mudança de estado ou contato ainda sem id no Resend.
  const needs = !old_record || old_record.status !== record.status || !record.resend_contact_id
  if (!needs) return new Response('ok: sem mudança', { status: 200 })

  const db = createClient(SUPABASE_URL, SERVICE_KEY)
  let firstName: string | undefined
  if (record.customer_id) {
    const { data } = await db.from('customers').select('name').eq('id', record.customer_id).maybeSingle()
    firstName = data?.name?.split(' ')[0]
  }
  const unsubscribed = record.status === 'unsubscribed'

  // Tenta atualizar primeiro (contato já existe); se não existir, cria.
  let res = await resend(`/contacts/${encodeURIComponent(record.email)}`, 'PATCH', {
    unsubscribed, ...(firstName ? { first_name: firstName } : {}),
  })
  if (res.status === 404) {
    res = await resend('/contacts', 'POST', {
      email: record.email,
      unsubscribed,
      ...(firstName ? { first_name: firstName } : {}),
      ...(SEGMENT_ID ? { segments: [{ id: SEGMENT_ID }] } : {}),
    })
  }
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    console.error('resend', res.status, data)
    // Só o código e a mensagem do Resend (ficam em net._http_response para diagnóstico).
    return new Response(`erro resend ${res.status}: ${String(data?.name ?? '')} ${String(data?.message ?? '').slice(0, 160)}`, { status: 502 })
  }

  if (data?.id && data.id !== record.resend_contact_id) {
    await db.from('newsletter').update({ resend_contact_id: data.id }).eq('id', record.id)
  }
  return new Response(JSON.stringify({ synced: true }), { status: 200 })
})
