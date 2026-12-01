// Avisos internos da loja: e-mail (ORDER_NOTIFY_EMAIL) e Telegram (TELEGRAM_BOT_TOKEN + TELEGRAM_CHAT_ID).
// Enviados só quando há algo a fazer: pagamento por cartão confirmado, ou cliente diz que já pagou.
import { sendEmail, layout, box, esc, euro } from './email.ts'
import { tg, allowedChats, ensureWebhook } from './telegram.ts'

export type ShopOrder = {
  id?: string
  order_number: string
  customer_name: string
  customer_email: string
  customer_phone?: string | null
  items: Array<{ name: string; qty: number; unitPrice?: number; price: number; note?: string }>
  discount: number | string | null
  shipping: number | string | null
  total: number | string
  payment_method: string
  notes?: string | null
  shipping_address?: Record<string, string | null> | null
}

const SITE_URL = () => (Deno.env.get('SITE_URL') ?? 'https://www.lusoprint.com').replace(/\/$/, '')
const METHOD: Record<string, string> = { stripe: 'cartão', mbway: 'MB WAY', transfer: 'transferência' }

export function itemsBox(o: ShopOrder) {
  const rows: [string, string][] = (o.items ?? []).map(i => [
    `${i.qty}× ${esc(i.name)}${i.note ? `<br><span style="color:#a09488;font-size:11px">${esc(i.note)}</span>` : ''}`,
    euro((i.unitPrice ?? i.price) * i.qty),
  ])
  if (Number(o.discount) > 0) rows.push(['Descontos', `−${euro(o.discount!)}`])
  rows.push(['Portes', Number(o.shipping) > 0 ? euro(o.shipping!) : 'Grátis'])
  rows.push(['<strong>Total</strong>', `<strong>${euro(o.total)}</strong>`])
  return box(`Encomenda #${esc(o.order_number)}`, rows)
}

function addressLines(a: ShopOrder['shipping_address']) {
  if (!a) return ''
  const ship = a.zone ? `CTT ${a.service && a.service !== 'Grátis' ? a.service : ''} · ${a.zone} · ${a.weight_kg ?? '?'} kg${a.customs ? ' · declaração aduaneira' : ''}` : ''
  return [a.name, a.address_line, [a.postal_code, a.city].filter(Boolean).join(' '), a.country, ship].filter(Boolean).join('\n')
}

type Button = { text: string; url?: string; callback_data?: string }

async function sendTelegram(text: string, buttons: Button[][] = []) {
  const chats = allowedChats()
  if (chats.length === 0) return
  if (buttons.some(row => row.some(b => b.callback_data))) await ensureWebhook()
  await Promise.all(chats.map(chat_id => tg('sendMessage', {
    chat_id, text, disable_web_page_preview: true,
    ...(buttons.length ? { reply_markup: { inline_keyboard: buttons } } : {}),
  })))
}

export async function notifyShop(
  o: ShopOrder, reason: 'paid' | 'claimed' | 'refunded', refund?: { refunded: number; full: boolean },
) {
  const method = METHOD[o.payment_method] ?? o.payment_method
  const headline = reason === 'paid'
    ? `✅ Encomenda paga #${o.order_number} — ${euro(o.total)} (${method})`
    : reason === 'refunded'
      ? `↩️ Reembolso ${refund?.full ? 'total' : 'parcial'} #${o.order_number} — ${euro(refund?.refunded ?? 0)} de ${euro(o.total)}`
      : `💶 Cliente diz que pagou #${o.order_number} — ${euro(o.total)} (${method}) — confirmar`
  const todo = reason === 'paid'
    ? 'Pagamento confirmado pelo Stripe. A encomenda já está em "Pago" no admin.'
    : reason === 'refunded'
      ? (refund?.full
        ? 'Reembolso feito no Stripe. A encomenda passou a "Reembolsado" no admin e o cliente recebeu um e-mail.'
        : 'Reembolso parcial feito no Stripe. A encomenda continua "Pago"; o valor devolvido ficou registado no admin.')
      : `Confirme no ${method === 'MB WAY' ? 'MB WAY' : 'banco'} que o valor chegou (referência ${o.order_number}) e marque como pago (no Telegram ou no admin).`
  const address = addressLines(o.shipping_address)
  const items = (o.items ?? []).map(i => `${i.qty}× ${i.name}${i.note ? ` (${i.note})` : ''}`).join('\n')
  const admin = `${SITE_URL()}/admin`

  const to = Deno.env.get('ORDER_NOTIFY_EMAIL') ?? ''
  const buttons: Button[][] = [
    ...(reason === 'claimed' && o.id ? [[{ text: '✅ Confirmo o recebimento', callback_data: `paid:${o.id}` }]] : []),
    [{ text: 'Abrir admin', url: admin }],
  ]
  const tasks: Promise<unknown>[] = [
    sendTelegram(`${headline}\n\n${todo}\n\n${o.customer_name} · ${o.customer_email}${o.customer_phone ? ` · ${o.customer_phone}` : ''}\n\n${items}\n\n${address}${o.notes ? `\n\nObs.: ${o.notes}` : ''}`, buttons),
  ]
  if (to) {
    tasks.push(sendEmail({
      to,
      replyTo: o.customer_email,
      subject: headline,
      html: layout(
        reason === 'paid' ? 'Encomenda paga' : reason === 'refunded' ? 'Reembolso' : 'Confirmar pagamento',
        `${esc(todo)}<br><br>${esc(o.customer_name)} · ${esc(o.customer_email)}${o.customer_phone ? ` · ${esc(o.customer_phone)}` : ''}`,
        itemsBox(o) +
          (address ? box('Envio', [['', esc(address).replace(/\n/g, '<br>')]]) : '') +
          (o.notes ? box('Observações do cliente', [['', esc(o.notes)]]) : ''),
        { href: admin, label: 'Abrir admin' },
      ),
      text: `${headline}\n\n${todo}\n\n${items}\n\n${address}\n\n${admin}`,
    }).then(r => { if (!r.ok) console.error('e-mail loja', r.error) }))
  }
  await Promise.all(tasks)
}
