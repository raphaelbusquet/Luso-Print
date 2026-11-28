// Envio de e-mails pela Resend, no mesmo visual dos e-mails já existentes.

const FROM = 'Lusoprint <noreply@lusoprint.com>'
const REPLY_TO = 'geral@lusoprint.com'

export const esc = (s: unknown) =>
  String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!))

export const euro = (n: number | string) => `€${Number(n).toFixed(2).replace('.', ',')}`

export async function sendEmail(opts: { to: string; subject: string; html: string; text: string; replyTo?: string }) {
  const key = Deno.env.get('RESEND_API_KEY')
  if (!key) return { ok: false, error: 'RESEND_API_KEY em falta' }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: FROM,
      reply_to: opts.replyTo ?? REPLY_TO,
      to: [opts.to],
      subject: opts.subject,
      html: opts.html,
      text: opts.text,
    }),
  })
  return { ok: res.ok, error: res.ok ? undefined : await res.text() }
}

export function layout(title: string, intro: string, body: string, cta?: { href: string; label: string }) {
  const button = cta
    ? `<a href="${esc(cta.href)}" style="display:inline-block;padding:13px 28px;background:#2b2722;color:#fff;text-decoration:none;border-radius:999px;font-family:Arial,sans-serif;font-size:11px;letter-spacing:0.18em;text-transform:uppercase">${esc(cta.label)}</a>`
    : ''
  return `
    <div style="font-family:Georgia,serif;max-width:520px;margin:0 auto;padding:48px 24px;color:#2b2722">
      <div style="font-size:11px;letter-spacing:0.28em;text-transform:uppercase;color:#a09488;margin-bottom:32px">Lusoprint</div>
      <h2 style="font-weight:400;font-size:24px;margin:0 0 8px">${esc(title)}</h2>
      <p style="color:#6b6059;font-size:14px;line-height:1.7;margin:0 0 28px">${intro}</p>
      ${body}
      ${button}
      <hr style="border:none;border-top:1px solid #e8e0d8;margin:40px 0 20px">
      <p style="font-size:11px;color:#c4b8ae;margin:0">Lusoprint · Portugal · <a href="https://www.lusoprint.com" style="color:#c4b8ae">lusoprint.com</a></p>
    </div>`
}

export function box(title: string, rows: [string, string][], extra = '') {
  const trs = rows.map(([k, v]) =>
    `<tr><td style="padding:5px 0;color:#6b6059;font-size:12px;vertical-align:top">${k}</td><td style="padding:5px 0;color:#2b2722;font-size:12px;text-align:right">${v}</td></tr>`,
  ).join('')
  return `
    <div style="background:#f8f5f1;border-radius:8px;padding:16px 20px;margin-bottom:24px;font-family:Arial,sans-serif">
      <div style="color:#a09488;letter-spacing:0.14em;text-transform:uppercase;font-size:10px;margin-bottom:10px">${esc(title)}</div>
      <table style="width:100%;border-collapse:collapse">${trs}</table>
      ${extra}
    </div>`
}
