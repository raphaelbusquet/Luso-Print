import { createClient } from 'jsr:@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

function buildPrompt(p: {
  name: string; letraColorName: string; letraHex: string
  nomeColorName: string; nomeHex: string; mono: boolean; size: 15 | 23
}): string {
  const colorDesc = p.mono
    ? `The entire piece is printed in a single color: ${p.nomeColorName} (${p.nomeHex}).`
    : `Two-tone: the large initial letter is printed in ${p.letraColorName} (${p.letraHex}), and the name "${p.name}" written across it is printed in ${p.nomeColorName} (${p.nomeHex}).`

  return `Product photo of a handmade 3D-printed wall decoration: a large bold block letter "${p.name.charAt(0).toUpperCase()}" approximately ${p.size}cm tall, with the name "${p.name}" written in a smaller flowing cursive script overlaid across the lower portion of the letter. ${colorDesc} Matte filament texture. The entire piece must be fully centered and visible in frame — nothing cropped. Warm natural background. Soft window light, shallow depth of field, premium lifestyle photography.`
}

// Auditoria 02/12/2026: cada imagem custa dinheiro na OpenAI → limite por pessoa e campos verificados.
const DAILY_LIMIT = 10
const HEX = /^#[0-9a-f]{6}$/i
const NAME = /^[\p{L}][\p{L}\p{M} '’.-]{0,29}$/u
const COLOR_NAME = /^[\p{L}\p{M} -]{1,30}$/u

function validParams(p: Record<string, unknown>) {
  if (typeof p.name !== 'string' || !NAME.test(p.name.trim())) return null
  if (typeof p.mono !== 'boolean' || (p.size !== 15 && p.size !== 23)) return null
  for (const k of ['letraColorName', 'nomeColorName']) if (typeof p[k] !== 'string' || !COLOR_NAME.test(p[k] as string)) return null
  for (const k of ['letraHex', 'nomeHex']) if (typeof p[k] !== 'string' || !HEX.test(p[k] as string)) return null
  return {
    name: p.name.trim(), mono: p.mono, size: p.size as 15 | 23,
    letraColorName: p.letraColorName as string, letraHex: p.letraHex as string,
    nomeColorName: p.nomeColorName as string, nomeHex: p.nomeHex as string,
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    // Verify authenticated user
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } }
    )
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const params = validParams(await req.json().catch(() => ({})))
    if (!params) {
      return new Response(JSON.stringify({ error: 'Dados inválidos.' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    // Limite diário por pessoa (registo só acessível pelas funções).
    const admin = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '')
    const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString()
    const { count } = await admin.from('image_generations').select('id', { count: 'exact', head: true })
      .eq('user_id', user.id).gte('created_at', since)
    if ((count ?? 0) >= DAILY_LIMIT) {
      return new Response(JSON.stringify({ error: `Atingiu o limite de ${DAILY_LIMIT} pré-visualizações por dia. Tente novamente amanhã.` }), {
        status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }
    await admin.from('image_generations').insert({ user_id: user.id })

    const res = await fetch('https://api.openai.com/v1/images/generations', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${Deno.env.get('OPENAI_API_KEY')}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-image-2',
        prompt: buildPrompt(params),
        n: 1,
        size: '1024x1024',
        quality: 'medium',
      }),
    })

    if (!res.ok) {
      const err = await res.json().catch(() => ({}))
      return new Response(JSON.stringify({ error: err?.error?.message ?? `HTTP ${res.status}` }), {
        status: res.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const data = await res.json()
    const item = data.data[0]
    const image = item.b64_json
      ? `data:image/png;base64,${item.b64_json}`
      : item.url

    return new Response(JSON.stringify({ image }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })

  } catch (e) {
    console.error('generate-sign-image', e)
    return new Response(JSON.stringify({ error: 'Não foi possível gerar a imagem.' }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
