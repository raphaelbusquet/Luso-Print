// Bot do Telegram da loja (TELEGRAM_BOT_TOKEN) e quem pode usá-lo (TELEGRAM_CHAT_ID, ids separados por vírgula).
const token = () => Deno.env.get('TELEGRAM_BOT_TOKEN') ?? ''

export const allowedChats = () =>
  (Deno.env.get('TELEGRAM_CHAT_ID') ?? '').split(',').map(s => s.trim()).filter(Boolean)

export const telegramEnabled = () => !!token() && allowedChats().length > 0

export async function tg(method: string, body: unknown): Promise<{ ok: boolean; result?: unknown } | null> {
  if (!token()) return null
  try {
    const r = await fetch(`https://api.telegram.org/bot${token()}/${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(8000),
    })
    const j = await r.json().catch(() => null)
    if (!r.ok || !j?.ok) console.error('telegram', method, r.status, JSON.stringify(j).slice(0, 200))
    return j
  } catch (e) {
    console.error('telegram', method, e)
    return null
  }
}

// Segredo que o Telegram envia em cada chamada ao webhook (derivado do token: nada extra a configurar).
export async function webhookSecret(): Promise<string> {
  const data = new TextEncoder().encode(`lusoprint-telegram-webhook:${token()}`)
  const hash = await crypto.subtle.digest('SHA-256', data)
  return [...new Uint8Array(hash)].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 48)
}

// Regista o endereço que recebe os cliques nos botões (idempotente; uma vez por instância).
let webhookReady = false
export async function ensureWebhook() {
  if (webhookReady || !token()) return
  const url = `${Deno.env.get('SUPABASE_URL')}/functions/v1/telegram-webhook`
  const j = await tg('setWebhook', { url, secret_token: await webhookSecret(), allowed_updates: ['callback_query'] })
  webhookReady = !!j?.ok
}
