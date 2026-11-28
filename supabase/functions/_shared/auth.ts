// Garante que a chamada veio de um Database Webhook (header com a service role key).
// A assinatura do JWT já é verificada pelo gateway (verify_jwt ligado);
// aqui só recusamos JWTs válidos de outros papéis, como a anon key pública.
export function isServiceRoleRequest(req: Request): boolean {
  const auth = req.headers.get('authorization') ?? ''
  const token = auth.replace(/^Bearer\s+/i, '')
  const payload = token.split('.')[1]
  if (!payload) return false
  try {
    const json = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/')))
    return json.role === 'service_role'
  } catch {
    return false
  }
}

export function unauthorized(): Response {
  return new Response('unauthorized', { status: 401 })
}
