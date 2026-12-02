// Limite de pedidos por ligação (IP cifrado), via public.rate_limit_hit no banco.
// Se o banco falhar, deixa passar (nunca bloqueia clientes por um erro nosso).
import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2'

async function sha256(text: string) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(hash)].map(b => b.toString(16).padStart(2, '0')).join('')
}

export function clientIp(req: Request): string {
  return (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() ||
    req.headers.get('cf-connecting-ip') || req.headers.get('x-real-ip') || 'desconhecido'
}

/** true = pode continuar; false = passou o limite. `window` no formato do Postgres, ex. '1 hour'. */
export async function withinLimit(db: SupabaseClient, req: Request, scope: string, limit: number, window: string): Promise<boolean> {
  try {
    const key = `${scope}:${(await sha256(`lusoprint:${clientIp(req)}`)).slice(0, 32)}`
    const { data, error } = await db.rpc('rate_limit_hit', { p_key: key, p_limit: limit, p_window: window })
    if (error) { console.error('rate limit', error.message); return true }
    return data !== false
  } catch (e) {
    console.error('rate limit', e)
    return true
  }
}
