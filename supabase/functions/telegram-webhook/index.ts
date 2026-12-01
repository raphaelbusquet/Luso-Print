// Cliques nos botões do bot da loja. "✅ Confirmo o recebimento" marca a encomenda como paga
// (o gatilho de orders envia ao cliente o e-mail "Pagamento confirmado").
// verify_jwt = false (config.toml): a autenticidade vem do cabeçalho secreto do Telegram
// e só as contas em TELEGRAM_CHAT_ID podem confirmar.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { tg, webhookSecret, allowedChats } from '../_shared/telegram.ts'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

const hour = () => new Intl.DateTimeFormat('pt-PT', { timeZone: 'Europe/Lisbon', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(new Date())
const ok = () => new Response('ok', { status: 200 })

type CallbackQuery = {
  id: string
  data?: string
  from: { id: number; first_name?: string }
  message?: { message_id: number; chat: { id: number }; text?: string; reply_markup?: { inline_keyboard: unknown[][] } }
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('method', { status: 405 })
  if (req.headers.get('x-telegram-bot-api-secret-token') !== await webhookSecret()) {
    return new Response('unauthorized', { status: 401 })
  }

  const update = await req.json().catch(() => null)
  const cq: CallbackQuery | undefined = update?.callback_query
  if (!cq) return ok()

  const answer = (text: string) => tg('answerCallbackQuery', { callback_query_id: cq.id, text, show_alert: false })

  if (!allowedChats().includes(String(cq.from.id))) {
    await answer('Sem permissão para confirmar pagamentos.')
    return ok()
  }

  const m = /^paid:([0-9a-f-]{36})$/i.exec(cq.data ?? '')
  if (!m) { await answer('Ação desconhecida.'); return ok() }
  const orderId = m[1]
  const who = cq.from.first_name || 'Telegram'

  const db = createClient(SUPABASE_URL, SERVICE_KEY)
  const { data: updated, error } = await db.from('orders')
    .update({ payment_status: 'paid' })
    .eq('id', orderId).eq('payment_status', 'pending')
    .select('order_number')
  if (error) {
    console.error(error)
    await answer('Erro ao confirmar. Tente no admin.')
    return ok()
  }

  let note: string
  if (updated?.length) {
    // Histórico do pedido: quem confirmou.
    await db.from('order_events').update({ by_email: `Telegram · ${who}` })
      .eq('order_id', orderId).eq('type', 'payment').eq('to_value', 'paid').is('by_email', null)
    note = `✅ Pago — confirmado por ${who} (${hour()}). O cliente recebeu o e-mail de confirmação.`
    await answer('Pagamento confirmado ✅')
  } else {
    const { data: o } = await db.from('orders').select('payment_status').eq('id', orderId).maybeSingle()
    const state = o?.payment_status === 'paid' ? 'já estava marcado como pago' : o ? `está "${o.payment_status}"` : 'não existe'
    note = `ℹ️ Este pedido ${state} — nada mudou.`
    await answer(`O pedido ${state}.`)
  }

  // Atualiza a mensagem: tira o botão de confirmar, mantém o link do admin.
  if (cq.message) {
    const keep = (cq.message.reply_markup?.inline_keyboard ?? [])
      .map(row => (row as Array<{ url?: string }>).filter(b => b.url))
      .filter(row => row.length)
    await tg('editMessageText', {
      chat_id: cq.message.chat.id,
      message_id: cq.message.message_id,
      text: `${cq.message.text ?? ''}\n\n${note}`,
      disable_web_page_preview: true,
      reply_markup: { inline_keyboard: keep },
    })
  }
  return ok()
})
