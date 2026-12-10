// Valida e resgata cupões. Substitui o acesso direto do navegador à tabela `coupons`
// (que expunha todos os códigos e e-mails).
//   POST { action: 'check',  code } → { status: 'valid' | 'invalid' | 'used', discount? }
//   POST { action: 'redeem', code } → { status: 'redeemed' | 'invalid' | 'used' }
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { BIRTHDAY_COUPON_CODE, birthdayCouponDiscount } from '../_shared/birthday-coupon.ts'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const SUPABASE_SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

const DISCOUNT = 0.1

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return json({ error: 'method' }, 405)

  let action: unknown, rawCode: unknown
  try {
    ;({ action, code: rawCode } = await req.json())
  } catch {
    return json({ error: 'invalid JSON' }, 400)
  }
  if (typeof rawCode !== 'string' || (action !== 'check' && action !== 'redeem')) {
    return json({ error: 'missing fields' }, 400)
  }
  const code = rawCode.trim().toUpperCase()
  if (!/^[A-Z0-9-]{4,20}$/.test(code)) return json({ status: 'invalid' })

  if (code === BIRTHDAY_COUPON_CODE) {
    const discount = birthdayCouponDiscount()
    if (!discount) return json({ status: 'invalid' })
    return action === 'check' ? json({ status: 'valid', discount }) : json({ status: 'redeemed' })
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY)

  if (action === 'check') {
    const { data } = await supabase.from('coupons').select('used').eq('code', code).maybeSingle()
    if (!data) return json({ status: 'invalid' })
    if (data.used) return json({ status: 'used' })
    return json({ status: 'valid', discount: DISCOUNT })
  }

  // redeem: só marca se ainda não estava usado (atómico)
  const { data: updated } = await supabase
    .from('coupons')
    .update({ used: true, used_at: new Date().toISOString() })
    .eq('code', code)
    .eq('used', false)
    .select('code')
  if (updated && updated.length > 0) return json({ status: 'redeemed' })

  const { data: exists } = await supabase.from('coupons').select('used').eq('code', code).maybeSingle()
  return json({ status: exists ? 'used' : 'invalid' })
})
