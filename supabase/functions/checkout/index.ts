// Checkout da loja. Ações (POST JSON { action, ... }):
//   config → métodos de pagamento disponíveis e regra de portes
//   quote  → total calculado no servidor para o cesto
//   create → grava cliente + encomenda, resgata cupão, envia e-mails; Stripe devolve URL de pagamento
//   status → resumo público da encomenda (por token)
//   pay    → nova sessão Stripe para uma encomenda por pagar (por token)
//   claim  → cliente diz que já pagou por MB WAY/transferência (avisa a loja; o admin confirma)
import { createClient, type SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { BIRTHDAY_COUPON_CODE, birthdayCouponDiscount } from '../_shared/birthday-coupon.ts'
import {
  checkLines, quoteOrder, isPortugal,
  type CartLine, type Catalog, type Quote, type ShippingTable, type ShippingZone, type Destination,
} from '../_shared/pricing.ts'
import {
  isValidEmail, isValidNif, isValidPhone, isValidPostalCode,
  normalizeEmail, normalizeNif, normalizePhone, normalizePostalCode,
} from '../_shared/validation.ts'
import { sendEmail, layout, box, esc, euro } from '../_shared/email.ts'
import { notifyShop, itemsBox } from '../_shared/shop-notify.ts'
import { withinLimit } from '../_shared/ratelimit.ts'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')!
const SITE_URL = (Deno.env.get('SITE_URL') ?? 'https://www.lusoprint.com').replace(/\/$/, '')
const STRIPE_KEY = Deno.env.get('STRIPE_SECRET_KEY') ?? ''
const MBWAY_PHONE = Deno.env.get('MBWAY_PHONE') ?? ''
const BANK_IBAN = Deno.env.get('BANK_IBAN') ?? ''
const BANK_HOLDER = Deno.env.get('BANK_HOLDER') ?? ''
const COUPON_PCT = 0.1
// Pré-visualizações de letreiros só da pasta pública do próprio Supabase.
const PREVIEW_PREFIX = `${SUPABASE_URL}/storage/v1/object/public/generated-images/`
const isOwnPreview = (u: unknown): u is string => typeof u === 'string' && u.startsWith(PREVIEW_PREFIX) && !u.includes('..')
// Fotos de produtos enviadas no admin (aba Produtos).
const PRODUCT_IMG_PREFIX = `${SUPABASE_URL}/storage/v1/object/public/product-images/`
const isProductPhoto = (u: unknown): u is string => typeof u === 'string' && u.startsWith(PRODUCT_IMG_PREFIX) && !u.includes('..')

type Method = 'stripe' | 'mbway' | 'transfer'
const availableMethods = (): Method[] => [
  ...(STRIPE_KEY ? ['stripe' as const] : []),
  ...(MBWAY_PHONE ? ['mbway' as const] : []),
  ...(BANK_IBAN && BANK_HOLDER ? ['transfer' as const] : []),
]
// MB WAY só funciona com número português.
const methodsFor = (country: string) => availableMethods().filter(m => m !== 'mbway' || isPortugal(country))

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })
const fail = (message: string, status = 400, code = 'invalid') => json({ error: code, message }, status)

/* ── Catálogo público (gerado no build do site) ─────────────────────────── */
let catalogCache: { at: number; data: Catalog | null } = { at: 0, data: null }
async function getCatalog(): Promise<Catalog | null> {
  if (catalogCache.data && Date.now() - catalogCache.at < 5 * 60_000) return catalogCache.data
  try {
    const res = await fetch(`${SITE_URL}/catalog.json`, { headers: { Accept: 'application/json' } })
    if (!res.ok) throw new Error(String(res.status))
    const data = await res.json() as Catalog
    if (!data?.prices || !data?.promo) throw new Error('formato')
    catalogCache = { at: Date.now(), data }
    return data
  } catch (e) {
    console.error('catálogo indisponível', e)
    return catalogCache.data // último bom, se houver; senão tudo fica "a conferir"
  }
}

/* ── Espelho dos produtos (tabela products) e pesos corrigidos no admin ─── */
let syncedGeneratedAt = ''
async function syncProducts(db: SupabaseClient, catalog: Catalog | null, force = false) {
  if (!catalog?.products?.length || !catalog.generatedAt) return { synced: false, reason: 'sem catálogo' }
  if (!force && syncedGeneratedAt === catalog.generatedAt) return { synced: false, reason: 'em dia' }
  const { data: state } = await db.from('products_sync').select('catalog_generated_at').maybeSingle()
  if (!force && state?.catalog_generated_at === catalog.generatedAt) { syncedGeneratedAt = catalog.generatedAt; return { synced: false, reason: 'em dia' } }
  const now = new Date().toISOString()
  const rows = catalog.products.map(p => ({ ...p, source: 'site', active: true, synced_at: now }))
  const { error } = await db.from('products').upsert(rows, { onConflict: 'id' })
  if (error) { console.error('sync produtos', error); return { synced: false, reason: error.message } }
  const ids = rows.map(r => r.id)
  await db.from('products').update({ active: false, synced_at: now }).not('id', 'in', `(${ids.map(i => `"${i}"`).join(',')})`).eq('active', true).eq('source', 'site')
  await db.from('products_sync').upsert({ id: true, catalog_generated_at: catalog.generatedAt, synced_at: now })
  syncedGeneratedAt = catalog.generatedAt
  overrideCache = { at: 0, data: { prices: {}, weights: {} } }
  return { synced: true, count: rows.length }
}

// Correções do admin por cima do catálogo publicado: pesos, preços dos produtos do site e
// produtos novos criados no admin (source = 'admin', só existem no banco).
type Overrides = { prices: Record<string, number>; weights: Record<string, number> }
let overrideCache: { at: number; data: Overrides } = { at: 0, data: { prices: {}, weights: {} } }
async function productOverrides(db: SupabaseClient): Promise<Overrides> {
  if (overrideCache.at && Date.now() - overrideCache.at < 60_000) return overrideCache.data
  const { data, error } = await db.from('products')
    .select('id,source,active,price,price_override,edit_price,weight_g,weight_override_g')
    .or('weight_override_g.not.is.null,price_override.not.is.null,source.eq.admin')
  if (error) { console.error('correções de produtos', error); return overrideCache.data }
  const out: Overrides = { prices: {}, weights: {} }
  for (const r of data ?? []) {
    if (r.source === 'admin') {
      if (!r.active) continue // escondido no admin: deixa de ter preço conferido
      out.prices[r.id] = Number(r.price)
      out.weights[r.id] = Number(r.weight_override_g ?? r.weight_g)
      continue
    }
    if (r.weight_override_g != null) out.weights[r.id] = Number(r.weight_override_g)
    if (r.edit_price && r.price_override != null) out.prices[r.id] = Number(r.price_override)
  }
  overrideCache = { at: Date.now(), data: out }
  return out
}

// Catálogo do site com as correções do admin por cima.
async function catalogWithWeights(db: SupabaseClient): Promise<Catalog | null> {
  const catalog = await getCatalog()
  if (!catalog) return null
  await syncProducts(db, catalog)
  const o = await productOverrides(db)
  return {
    ...catalog,
    prices: { ...catalog.prices, ...o.prices },
    weights: { ...(catalog.weights ?? {}), ...o.weights },
  }
}

/* ── Tabela de portes (shipping_* no banco) ────────────────────────────── */
let shippingCache: { at: number; data: ShippingTable | null } = { at: 0, data: null }
async function getShipping(db: SupabaseClient): Promise<ShippingTable | null> {
  if (shippingCache.data && Date.now() - shippingCache.at < 5 * 60_000) return shippingCache.data
  try {
    const [settings, zones, rates, countries] = await Promise.all([
      db.from('shipping_settings').select('*').maybeSingle(),
      db.from('shipping_zones').select('code,name,customs,free_over_eur,fixed_eur,vat_exempt').eq('active', true),
      db.from('shipping_rates').select('zone_code,service,max_kg,home_eur').limit(5000),
      db.from('shipping_countries').select('name,zone_code,customs,sort,postal_zone').limit(1000),
    ])
    const err = settings.error ?? zones.error ?? rates.error ?? countries.error
    if (err) throw err
    const table: ShippingTable = {
      vatPct: Number(settings.data?.vat_pct ?? 23),
      roundUpTo: Number(settings.data?.round_up_to ?? 1),
      defaultWeightG: Number(settings.data?.default_weight_g ?? 400),
      zones: {},
      countries: {},
    }
    for (const z of zones.data ?? []) {
      table.zones[z.code] = {
        ...z, free_over_eur: z.free_over_eur == null ? null : Number(z.free_over_eur),
        fixed_eur: z.fixed_eur == null ? null : Number(z.fixed_eur), vat_exempt: !!z.vat_exempt, rates: [],
      } as ShippingZone
    }
    for (const r of rates.data ?? []) {
      table.zones[r.zone_code]?.rates.push({ service: r.service, max_kg: Number(r.max_kg), home_eur: r.home_eur == null ? null : Number(r.home_eur) })
    }
    const sorted = [...(countries.data ?? [])].sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name, 'pt'))
    for (const c of sorted) if (table.zones[c.zone_code]) table.countries[c.name] = { name: c.name, zone_code: c.zone_code, customs: c.customs, postal_zone: c.postal_zone }
    if (!table.zones.PTC?.rates.length) throw new Error('tabela de portes vazia')
    shippingCache = { at: Date.now(), data: table }
    return table
  } catch (e) {
    console.error('portes indisponíveis', e)
    return shippingCache.data
  }
}

const destinationOf = (c: Partial<CustomerInput> | undefined): Destination => ({
  country: c?.country?.trim() || 'Portugal',
  postalCode: c?.postal_code ?? '',
})

/* ── Cupão ──────────────────────────────────────────────────────────────── */
const normCoupon = (c: unknown) => (typeof c === 'string' ? c.trim().toUpperCase() : '')

async function couponPct(db: SupabaseClient, code: string): Promise<number> {
  if (!code || !/^[A-Z0-9-]{4,20}$/.test(code)) return 0
  if (code === BIRTHDAY_COUPON_CODE) return birthdayCouponDiscount()
  const { data } = await db.from('coupons').select('used').eq('code', code).maybeSingle()
  return data && !data.used ? COUPON_PCT : 0
}

/* ── Cliente ────────────────────────────────────────────────────────────── */
type CustomerInput = {
  name: string; email: string; phone: string; nif?: string
  address_line: string; postal_code: string; city: string; country?: string
}

function validateCustomer(c: Partial<CustomerInput> | undefined): string | null {
  if (!c) return 'Dados em falta.'
  if (!c.name?.trim() || c.name.length > 120) return 'Indique o nome.'
  if (!c.email || !isValidEmail(c.email)) return 'E-mail inválido.'
  if (!c.phone || !isValidPhone(c.phone)) return 'Telefone inválido.'
  const country = c.country?.trim() || 'Portugal'
  if (c.nif && c.nif.trim() && !isValidNif(c.nif, country)) return 'NIF inválido.'
  if (!c.address_line?.trim() || c.address_line.length > 200) return 'Indique a morada.'
  if (!c.postal_code || !isValidPostalCode(c.postal_code, country)) return 'Código postal inválido.'
  if (!c.city?.trim() || c.city.length > 80) return 'Indique a localidade.'
  return null
}

async function upsertCustomer(db: SupabaseClient, c: CustomerInput, userId: string | null) {
  const email = normalizeEmail(c.email)
  const country = c.country?.trim() || 'Portugal'
  const row = {
    name: c.name.trim(),
    phone: normalizePhone(c.phone),
    nif: c.nif?.trim() ? normalizeNif(c.nif) : null,
    address_line: c.address_line.trim(),
    postal_code: normalizePostalCode(c.postal_code, country),
    city: c.city.trim(),
    country,
  }
  const { data: existing } = await db.from('customers').select('id,user_id,nif').eq('email', email).maybeSingle()
  if (existing) {
    // Mantém o NIF antigo se desta vez não foi indicado.
    const update = { ...row, nif: row.nif ?? existing.nif, user_id: existing.user_id ?? userId }
    const { data, error } = await db.from('customers').update(update).eq('id', existing.id).select().single()
    if (error) throw error
    return data
  }
  const { data, error } = await db.from('customers').insert({ ...row, email, user_id: userId }).select().single()
  if (error) throw error
  return data
}

/* ── Instruções de pagamento ────────────────────────────────────────────── */
type OrderRow = {
  id: string; order_number: string; public_token: string; customer_name: string; customer_email: string
  items: Array<{ name: string; qty: number; unitPrice?: number; price: number; note?: string; img?: string; previewUrl?: string }>
  subtotal: number; discount: number; shipping: number; total: number; coupon_code: string | null
  status: string; payment_method: string; payment_status: string; created_at: string; paid_at: string | null
  shipping_address: Record<string, string | null> | null; stripe_session_id: string | null
  customer_phone: string | null; notes: string | null; payment_claimed_at: string | null
}

function paymentInstructions(o: Pick<OrderRow, 'payment_method' | 'order_number' | 'total'>) {
  if (o.payment_method === 'mbway') {
    return { method: 'mbway', phone: MBWAY_PHONE, amount: Number(o.total), reference: o.order_number }
  }
  if (o.payment_method === 'transfer') {
    return { method: 'transfer', iban: BANK_IBAN, holder: BANK_HOLDER, amount: Number(o.total), reference: o.order_number }
  }
  return { method: o.payment_method, amount: Number(o.total), reference: o.order_number }
}

const orderUrl = (o: Pick<OrderRow, 'public_token'>) => `${SITE_URL}/encomenda/${o.public_token}`

function publicSummary(o: OrderRow) {
  return {
    order_number: o.order_number,
    created_at: o.created_at,
    customer_name: o.customer_name,
    status: o.status,
    payment_method: o.payment_method,
    payment_status: o.payment_status,
    paid_at: o.paid_at,
    payment_claimed_at: o.payment_claimed_at,
    items: (o.items ?? []).map(i => ({ name: i.name, qty: i.qty, unitPrice: i.unitPrice ?? i.price, note: i.note, img: photoUrl(i) })),
    subtotal: Number(o.subtotal ?? o.total),
    discount: Number(o.discount ?? 0),
    shipping: Number(o.shipping ?? 0),
    total: Number(o.total),
    shipping_address: o.shipping_address,
    instructions: o.payment_status === 'pending' ? paymentInstructions(o) : null,
  }
}

/* ── Stripe (API REST, sem SDK) ─────────────────────────────────────────── */
// Foto pública do artigo: pré-visualização personalizada (https) ou foto da loja (/assets/…).
function photoUrl(i: { img?: string; previewUrl?: string }): string | undefined {
  if (isOwnPreview(i.previewUrl)) return i.previewUrl
  if (typeof i.img === 'string' && /^\/assets\/[\w./-]+$/.test(i.img)) return `${SITE_URL}${encodeURI(i.img)}`
  if (isProductPhoto(i.img)) return i.img
  return undefined
}

// Cada produto e os portes como linhas do Stripe (a cliente vê o "carrinho" na página de pagamento).
// Se as linhas não somarem o total (descontos/cupão), usa uma linha única com o total.
function stripeLineItems(o: OrderRow): Record<string, string> {
  const cents = (n: number) => Math.round(Number(n) * 100)
  const lines = (o.items ?? [])
    .filter(i => i.qty > 0)
    .map(i => ({ name: i.name, qty: i.qty, unit: cents(i.unitPrice ?? i.price), note: i.note, img: photoUrl(i) }))
  if (Number(o.shipping) > 0) lines.push({ name: 'Portes de envio', qty: 1, unit: cents(o.shipping), note: undefined, img: undefined })
  const sum = lines.reduce((s, l) => s + l.unit * l.qty, 0)
  const ok = lines.length > 0 && lines.length <= 100 && lines.every(l => l.unit > 0) && sum === cents(o.total)
  const out: Record<string, string> = {}
  if (ok) {
    lines.forEach((l, n) => {
      out[`line_items[${n}][quantity]`] = String(l.qty)
      out[`line_items[${n}][price_data][currency]`] = 'eur'
      out[`line_items[${n}][price_data][unit_amount]`] = String(l.unit)
      out[`line_items[${n}][price_data][product_data][name]`] = l.name.slice(0, 250)
      if (l.note) out[`line_items[${n}][price_data][product_data][description]`] = String(l.note).slice(0, 480)
      if (l.img) out[`line_items[${n}][price_data][product_data][images][0]`] = l.img
    })
    return out
  }
  const itemsText = (o.items ?? []).map(i => `${i.qty}× ${i.name}`).join(', ').slice(0, 480)
  return {
    'line_items[0][quantity]': '1',
    'line_items[0][price_data][currency]': 'eur',
    'line_items[0][price_data][unit_amount]': String(cents(o.total)),
    'line_items[0][price_data][product_data][name]': `Encomenda ${o.order_number}`,
    'line_items[0][price_data][product_data][description]': itemsText || 'Lusoprint',
  }
}

async function createStripeSession(o: OrderRow): Promise<{ id: string; url: string }> {
  const form = new URLSearchParams({
    mode: 'payment',
    'payment_method_types[0]': 'card',
    locale: 'pt',
    customer_email: o.customer_email,
    client_reference_id: o.id,
    'metadata[order_id]': o.id,
    'metadata[order_number]': o.order_number,
    'payment_intent_data[metadata][order_id]': o.id,
    'payment_intent_data[description]': `Lusoprint ${o.order_number}`,
    ...stripeLineItems(o),
    success_url: `${orderUrl(o)}?pagamento=ok`,
    cancel_url: `${orderUrl(o)}?pagamento=cancelado`,
  })
  const res = await fetch('https://api.stripe.com/v1/checkout/sessions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${STRIPE_KEY}`,
      'Content-Type': 'application/x-www-form-urlencoded',
      // Mesmo pedido no mesmo minuto (duplo clique) → mesma sessão.
      'Idempotency-Key': `${o.id}-${Math.floor(Date.now() / 60_000)}`,
    },
    body: form,
  })
  const data = await res.json()
  if (!res.ok) throw new Error(data?.error?.message ?? 'Stripe indisponível')
  return { id: data.id, url: data.url }
}

/* ── E-mails ────────────────────────────────────────────────────────────── */
function instructionsBox(o: OrderRow) {
  if (o.payment_method === 'mbway') {
    return box('Pagamento por MB WAY', [
      ['Enviar para', `<strong>${esc(MBWAY_PHONE)}</strong>`],
      ['Valor', `<strong>${euro(o.total)}</strong>`],
      ['Mensagem', esc(o.order_number)],
    ], '<p style="font-size:11px;color:#6b6059;margin:10px 0 0">Começamos a produção assim que o pagamento for confirmado.</p>')
  }
  if (o.payment_method === 'transfer') {
    return box('Pagamento por transferência', [
      ['IBAN', `<strong>${esc(BANK_IBAN)}</strong>`],
      ['Titular', esc(BANK_HOLDER)],
      ['Valor', `<strong>${euro(o.total)}</strong>`],
      ['Descritivo', esc(o.order_number)],
    ], '<p style="font-size:11px;color:#6b6059;margin:10px 0 0">Indique o número da encomenda no descritivo. Começamos a produção assim que o pagamento for confirmado.</p>')
  }
  return ''
}

// Cliente: dados de pagamento (MB WAY / transferência). Cartão: o e-mail sai quando o Stripe confirmar.
// A loja só é avisada quando há algo a fazer (notifyShop): cartão pago ou cliente diz que já pagou.
async function sendOrderEmails(o: OrderRow) {
  if (o.payment_method === 'stripe') return
  const first = esc(o.customer_name.split(' ')[0])
  const button = o.payment_method === 'mbway' ? 'Já fiz o MB WAY' : 'Já fiz a transferência'
  const html = layout(
    'Recebemos a sua encomenda',
    `Olá ${first}, obrigado pela sua encomenda! Falta só o pagamento — os dados estão abaixo.<br><br>` +
      `Depois de pagar, abra a encomenda e carregue em «${button}». ` +
      'Assim que confirmarmos o pagamento, avisamos por e-mail e a sua encomenda segue para produção.',
    instructionsBox(o) + itemsBox(o),
    { href: orderUrl(o), label: 'Abrir encomenda' },
  )
  const text = `Recebemos a sua encomenda #${o.order_number}.\nTotal: ${euro(o.total)}\n` +
    (o.payment_method === 'mbway' ? `MB WAY para ${MBWAY_PHONE}, mensagem ${o.order_number}.\n` : `Transferência para ${BANK_IBAN} (${BANK_HOLDER}), descritivo ${o.order_number}.\n`) +
    `Depois de pagar, carregue em «${button}» em ${orderUrl(o)}. Assim que confirmarmos o pagamento, avisamos por e-mail.`
  const r = await sendEmail({ to: o.customer_email, subject: `Encomenda #${o.order_number} — dados de pagamento`, html, text })
  if (!r.ok) console.error('e-mail cliente', r.error)
}

/* ── Handler ────────────────────────────────────────────────────────────── */
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return fail('Método não suportado.', 405)

  let body: Record<string, unknown>
  try { body = await req.json() } catch { return fail('JSON inválido.') }
  const action = body.action
  const db = createClient(SUPABASE_URL, SERVICE_KEY)

  try {
    const shipping = await getShipping(db)
    const enabled = availableMethods().length > 0 && !!shipping

    if (action === 'sync_products') {
      // Botão "Atualizar do site" no admin: copia o catálogo publicado para a tabela products. Só para admins.
      const { data: isAdmin } = await createClient(SUPABASE_URL, ANON_KEY, {
        global: { headers: { Authorization: req.headers.get('authorization') ?? '' } },
      }).rpc('is_admin')
      if (isAdmin !== true) return fail('Sem permissão.', 403, 'forbidden')
      catalogCache = { at: 0, data: null }
      return json(await syncProducts(db, await getCatalog(), true))
    }

    if (action === 'config') {
      await syncProducts(db, await getCatalog()).catch(e => console.error('sync produtos', e))
      return json({
        enabled,
        methods: availableMethods(),
        countries: shipping ? Object.values(shipping.countries).map(c => ({ name: c.name, customs: c.customs })) : [],
        freeOver: shipping?.zones.PTC?.free_over_eur ?? null,
      })
    }

    if (action === 'quote' || action === 'create') {
      if (!enabled) return fail('O checkout ainda não está disponível.', 503, 'disabled')
      const lines = body.items as CartLine[]
      const lineErr = checkLines(lines)
      if (lineErr) return fail(lineErr)
      const customer = body.customer as CustomerInput | undefined
      const destination = destinationOf(customer)
      const country = destination.country
      const automaticDiscount = birthdayCouponDiscount()
      const code = automaticDiscount ? BIRTHDAY_COUPON_CODE : normCoupon(body.coupon)
      const pct = automaticDiscount || await couponPct(db, code)
      const quote: Quote = quoteOrder({ lines, catalog: await catalogWithWeights(db), now: new Date(), couponPct: pct, destination, shipping })

      if (action === 'quote') {
        return json({ quote, coupon: code ? { code, valid: pct > 0 } : null, methods: methodsFor(country) })
      }

      // ── create ──
      // Contra robôs: no máximo 5 encomendas por hora vindas da mesma ligação.
      if (!(await withinLimit(db, req, 'checkout-create', 5, '1 hour'))) {
        return fail('Muitas encomendas seguidas a partir desta ligação. Tente novamente daqui a pouco ou fale connosco pelo WhatsApp.', 429, 'rate_limited')
      }
      const custErr = validateCustomer(customer)
      if (custErr) return fail(custErr)
      if (!isPortugal(country) && !shipping!.countries[country]) return fail('Ainda não enviamos para este país. Fale connosco pelo WhatsApp.', 400, 'country')
      if (quote.shippingPending) return fail('Não conseguimos calcular os portes desta encomenda. Fale connosco pelo WhatsApp.', 400, 'shipping')
      if (body.accept_terms !== true) return fail('É preciso aceitar os termos.')
      const method = body.payment_method as Method
      if (!methodsFor(country).includes(method)) return fail('Método de pagamento indisponível para este destino.')
      if (code && pct === 0) return fail('O cupão já foi utilizado ou não é válido.', 409, 'coupon')
      const notes = typeof body.notes === 'string' && body.notes.trim() ? body.notes.trim().slice(0, 1000) : null

      // Utilizador com sessão (opcional): liga o cliente à conta.
      let userId: string | null = null
      const auth = req.headers.get('authorization')
      if (auth) {
        const { data } = await createClient(SUPABASE_URL, ANON_KEY, { global: { headers: { Authorization: auth } } }).auth.getUser()
        userId = data.user?.id ?? null
      }

      // Resgata os cupões de uso único de forma atómica; o cupão de aniversário pode ser partilhado.
      const singleUseCoupon = quote.couponDiscount > 0 && code && code !== BIRTHDAY_COUPON_CODE
      if (singleUseCoupon) {
        const { data: redeemed } = await db.from('coupons')
          .update({ used: true, used_at: new Date().toISOString() })
          .eq('code', code).eq('used', false).select('code')
        if (!redeemed?.length) return fail('O cupão já foi utilizado.', 409, 'coupon')
      }

      let order: OrderRow
      try {
        const c = await upsertCustomer(db, customer!, userId)
        const items = quote.lines.map(l => ({
          name: l.name, qty: l.qty, price: l.price, unitPrice: l.unitPrice,
          ...(l.productId ? { productId: l.productId } : {}),
          ...(l.note ? { note: l.note } : {}),
          ...(l.size ? { size: l.size } : {}),
          ...(l.mono != null ? { mono: l.mono } : {}),
          ...(l.letraColorName ? { letraColorName: l.letraColorName } : {}),
          ...(l.nomeColorName ? { nomeColorName: l.nomeColorName } : {}),
          ...(isOwnPreview(l.previewUrl) ? { previewUrl: l.previewUrl } : {}),
          ...(typeof l.img === 'string' && /^\/assets\/[\w./-]+$/.test(l.img) ? { img: l.img } : {}),
          ...(l.verified ? {} : { priceCheck: true }),
        }))
        const { data, error } = await db.from('orders').insert({
          customer_id: c.id,
          customer_name: c.name,
          customer_email: c.email,
          customer_phone: c.phone,
          nif: c.nif,
          shipping_address: {
            name: c.name, address_line: c.address_line, postal_code: c.postal_code, city: c.city, country: c.country,
            zone: quote.shippingZone, service: quote.shippingService, weight_kg: String(quote.weightKg),
            ...(quote.customs ? { customs: 'sim' } : {}),
          },
          items,
          subtotal: quote.subtotal,
          discount: Math.round((quote.promoSavings + quote.couponDiscount) * 100) / 100,
          shipping: quote.shipping,
          coupon_code: quote.couponDiscount > 0 ? code || null : null,
          total: quote.total,
          notes,
          status: 'received',
          payment_method: method,
          payment_status: 'pending',
          source: 'site',
          price_check: quote.priceCheck === 'review' ? 'review' : null,
        }).select().single()
        if (error) throw error
        order = data as OrderRow

        if (body.marketing_opt_in === true) {
          await db.from('newsletter').upsert({
            email: c.email, status: 'subscribed', consent_at: new Date().toISOString(),
            source: 'checkout', customer_id: c.id, unsubscribed_at: null,
          }, { onConflict: 'email' })
        }
      } catch (e) {
        if (singleUseCoupon) await db.from('coupons').update({ used: false, used_at: null }).eq('code', code)
        throw e
      }

      let redirect: string | null = null
      if (method === 'stripe') {
        try {
          const s = await createStripeSession(order)
          await db.from('orders').update({ stripe_session_id: s.id }).eq('id', order.id)
          redirect = s.url
        } catch (e) {
          console.error('stripe', e)
        }
      }

      await sendOrderEmails(order)
      return json({ token: order.public_token, order_number: order.order_number, total: Number(order.total), redirect })
    }

    if (action === 'status' || action === 'pay' || action === 'claim') {
      const token = typeof body.token === 'string' ? body.token : ''
      if (!/^[0-9a-f-]{36}$/i.test(token)) return fail('Encomenda não encontrada.', 404, 'not_found')
      const { data } = await db.from('orders').select('*').eq('public_token', token).maybeSingle()
      if (!data) return fail('Encomenda não encontrada.', 404, 'not_found')
      const order = data as OrderRow

      if (action === 'status') {
        return json({ order: publicSummary(order), can_pay_online: order.payment_method === 'stripe' && order.payment_status === 'pending' && !!STRIPE_KEY })
      }
      if (action === 'claim') {
        // "Já fiz o pagamento": regista uma vez e avisa a loja; o admin confirma depois.
        if (order.payment_method !== 'mbway' && order.payment_method !== 'transfer') return fail('Esta encomenda não é paga por MB WAY ou transferência.', 409, 'not_manual')
        if (order.payment_status !== 'pending') return json({ order: publicSummary(order) })
        if (!order.payment_claimed_at && !(await withinLimit(db, req, 'checkout-claim', 10, '1 hour'))) {
          return fail('Muitos pedidos seguidos. Tente novamente daqui a pouco.', 429, 'rate_limited')
        }
        if (!order.payment_claimed_at) {
          const { data: claimed } = await db.from('orders')
            .update({ payment_claimed_at: new Date().toISOString() })
            .eq('id', order.id).is('payment_claimed_at', null).select().maybeSingle()
          if (claimed) {
            await notifyShop(claimed as OrderRow, 'claimed')
            return json({ order: publicSummary(claimed as OrderRow) })
          }
        }
        return json({ order: publicSummary(order) })
      }
      if (order.payment_method !== 'stripe' || order.payment_status !== 'pending' || !STRIPE_KEY) {
        return fail('Esta encomenda não está à espera de pagamento por cartão.', 409, 'not_payable')
      }
      const s = await createStripeSession(order)
      await db.from('orders').update({ stripe_session_id: s.id }).eq('id', order.id)
      return json({ redirect: s.url })
    }

    return fail('Ação desconhecida.')
  } catch (e) {
    console.error('checkout', e)
    return fail('Não foi possível concluir. Tente novamente ou fale connosco.', 500, 'server')
  }
})
