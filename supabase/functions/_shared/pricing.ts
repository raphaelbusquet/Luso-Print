import { acceptsAdditionalDiscount, isDiscountedNfcPack } from './discount-eligibility.ts'
import { NAIL_KIT_PERSONALIZATION_ID, NAIL_KIT_PERSONALIZATION_PRICE } from './nail-kit-addons.ts'
import { F1_PRODUCT_ID, f1Quantity, f1UnitPrice } from './f1-pricing.ts'

// Cálculo do total da encomenda. Usado pela edge function `checkout` (fonte da verdade)
// e pelo site. Espelha a conta do cesto (CartContext): preço × % da promoção, depois cupão.

export type CartLine = {
  productId?: string
  name: string
  price: number
  qty: number
  note?: string
  size?: number
  mono?: boolean
  letraColorName?: string
  nomeColorName?: string
  previewUrl?: string
  img?: string // caminho da foto no site (/assets/…), para o Stripe e a página da encomenda
}

export type Catalog = {
  generatedAt?: string
  prices: Record<string, number>
  promo: { from: string; to: string; defaultPct: number; pct: Record<string, number> }
  weights?: Record<string, number> // gramas por produto, já com embalagem
  products?: Array<{ id: string; name: string; price: number; img: string | null; category: string; weight_g: number; [k: string]: unknown }>
}

export type PricedLine = CartLine & { unitPrice: number; lineTotal: number; verified: boolean }

export type Quote = {
  lines: PricedLine[]
  subtotal: number          // preços normais
  promoSavings: number      // desconto da promoção
  couponDiscount: number    // desconto do cupão
  itemsTotal: number        // produtos depois dos descontos
  shipping: number
  shippingPending: boolean  // portes a combinar (destino desconhecido ou acima do peso máximo)
  shippingZone: string | null
  shippingService: string | null
  customs: boolean          // fora da UE: declaração aduaneira, taxas por conta do cliente
  weightKg: number
  total: number
  priceCheck: 'ok' | 'review'
}

/* ── Portes (tabela CTT no banco) ───────────────────────────────────────── */
export type ShippingRate = { service: string; max_kg: number; home_eur: number | null }
export type ShippingZone = {
  code: string; name: string; customs: boolean | null; free_over_eur: number | null
  fixed_eur: number | null   // preço final fixo (ex.: ilhas)
  vat_exempt: boolean        // correio postal: sem IVA
  rates: ShippingRate[]
}
export type ShippingCountry = { name: string; zone_code: string; customs: boolean; postal_zone?: string | null }
export type ShippingTable = {
  vatPct: number
  roundUpTo: number
  defaultWeightG: number
  zones: Record<string, ShippingZone>
  countries: Record<string, ShippingCountry>
}
export type Destination = { country: string; postalCode?: string }

// Zona CTT do destino. Portugal e Espanha dependem do código postal.
export function zoneCodeFor(table: ShippingTable, dest: Destination): string | null {
  const country = dest.country?.trim() || 'Portugal'
  const digits = (dest.postalCode ?? '').replace(/\D/g, '')
  if (isPortugal(country)) {
    const n = Number(digits.slice(0, 2))
    if (n >= 90 && n <= 94) return 'MAD' // Madeira e Porto Santo: 9000–9499
    if (n >= 95 && n <= 99) return 'AZR' // Açores: 9500–9999
    return 'PTC'
  }
  if (/^espanha$/i.test(country)) {
    // Baleares (07), Canárias (35, 38), Ceuta (51), Melilha (52)
    return ['07', '35', '38', '51', '52'].includes(digits.slice(0, 2)) ? 'SPO' : 'SPM'
  }
  return table.countries[country]?.zone_code ?? null
}

// Zona do Correio Registado Internacional (alternativa ao Expresso até 2 kg).
export function postalZoneFor(table: ShippingTable, dest: Destination, zoneCode: string | null): string | null {
  if (zoneCode === 'SPO') return 'POST_EU' // Canárias, Ceuta e Melilha estão na "Europa" do correio
  const country = dest.country?.trim() || 'Portugal'
  if (isPortugal(country) || /^espanha$/i.test(country)) return null
  return table.countries[country]?.postal_zone ?? null
}

export const lineWeightG = (l: CartLine, catalog: Catalog | null, defaultG: number) =>
  (l.productId && catalog?.weights?.[l.productId]) || defaultG

// Domicílio mais barato que aguenta o peso, + IVA (se aplicável), arredondado para cima.
export function shippingCost(zone: ShippingZone, weightKg: number, vatPct: number, roundUpTo: number) {
  if (zone.fixed_eur != null) return { price: zone.fixed_eur, service: 'preço fixo' }
  let best: { net: number; service: string } | null = null
  const services = new Set(zone.rates.map(r => r.service))
  for (const service of services) {
    const fit = zone.rates
      .filter(r => r.service === service && r.home_eur != null && r.max_kg >= weightKg)
      .sort((a, b) => a.max_kg - b.max_kg)[0]
    if (fit && (!best || fit.home_eur! < best.net)) best = { net: fit.home_eur!, service }
  }
  if (!best) return null
  const gross = Math.round(best.net * (1 + (zone.vat_exempt ? 0 : vatPct) / 100) * 100) / 100
  const price = Math.ceil(gross / roundUpTo - 1e-9) * roundUpTo
  return { price: Math.round(price * 100) / 100, service: best.service }
}

export const MAX_LINES = 40
export const MAX_QTY = 100

const round2 = (n: number) => Math.round(n * 100) / 100

export function lisbonDate(now: Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Lisbon', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now)
  const get = (t: string) => parts.find(p => p.type === t)?.value
  return `${get('year')}-${get('month')}-${get('day')}`
}

export const isPortugal = (country: string | undefined | null) =>
  !country || /^(portugal|pt)$/i.test(country.trim())

// Valida a forma das linhas vindas do navegador. Devolve mensagem de erro ou null.
export function checkLines(lines: unknown): string | null {
  if (!Array.isArray(lines) || lines.length === 0) return 'O cesto está vazio.'
  if (lines.length > MAX_LINES) return 'Demasiados artigos no cesto.'
  for (const l of lines as CartLine[]) {
    if (!l || typeof l.name !== 'string' || !l.name.trim() || l.name.length > 200) return 'Artigo inválido.'
    if (typeof l.price !== 'number' || !Number.isFinite(l.price) || l.price <= 0 || l.price > 10000) return 'Preço inválido.'
    if (!Number.isInteger(l.qty) || l.qty < 1 || l.qty > MAX_QTY) return 'Quantidade inválida.'
    if (l.note != null && (typeof l.note !== 'string' || l.note.length > 1000)) return 'Nota demasiado longa.'
    if (l.img != null && (typeof l.img !== 'string' || l.img.length > 300)) return 'Artigo inválido.'
  }
  return null
}

export function quoteOrder(opts: {
  lines: CartLine[]
  catalog: Catalog | null
  now: Date
  couponPct: number
  destination: Destination
  shipping: ShippingTable | null
}): Quote {
  const { lines, catalog, now, couponPct, destination, shipping } = opts
  const today = lisbonDate(now)
  const promoActive = !!catalog && today >= catalog.promo.from && today <= catalog.promo.to

  const organizerQuantity = f1Quantity(lines)
  let review = !catalog
  const priced: PricedLine[] = lines.map(l => {
    const personalization = l.productId === NAIL_KIT_PERSONALIZATION_ID
    const known = personalization ? NAIL_KIT_PERSONALIZATION_PRICE : l.productId && catalog ? catalog.prices[l.productId] : undefined
    // Nunca abaixo do preço de catálogo; variantes (tamanhos, temas) podem custar mais.
    // Os lotes NFC de Esmalte têm preço fixo no catálogo, mesmo em cestos guardados antes da promoção.
    const fixedNfcPack = isDiscountedNfcPack(l.productId)
    const regular = known === undefined ? l.price : personalization || fixedNfcPack ? known : Math.max(l.price, known)
    const verified = known !== undefined && (fixedNfcPack || Math.abs(known - l.price) < 0.005)
    if (!verified) review = true
    const pct = promoActive && acceptsAdditionalDiscount(l.productId) ? (catalog!.promo.pct[l.productId ?? ''] ?? catalog!.promo.defaultPct) : 100
    const volumePrice = l.productId === F1_PRODUCT_ID ? f1UnitPrice(regular, organizerQuantity) : regular
    const unitPrice = promoActive ? Math.round(volumePrice * pct) / 100 : volumePrice
    return { ...l, price: regular, unitPrice, lineTotal: round2(unitPrice * l.qty), verified }
  })

  const subtotal = round2(priced.reduce((s, l) => s + l.price * l.qty, 0))
  const discounted = priced.reduce((s, l) => s + l.unitPrice * l.qty, 0)
  const eligible = priced.reduce((s, l) => s + (acceptsAdditionalDiscount(l.productId) ? l.unitPrice * l.qty : 0), 0)
  const itemsTotal = round2(discounted - eligible * couponPct)
  const promoSavings = round2(subtotal - discounted)
  const couponDiscount = round2(discounted - itemsTotal)

  const weightG = lines.reduce((s, l) => s + lineWeightG(l, catalog, shipping?.defaultWeightG ?? 400) * l.qty, 0)
  const weightKg = Math.round(weightG) / 1000
  const code = shipping ? zoneCodeFor(shipping, destination) : null
  const zone = code ? shipping!.zones[code] : undefined
  const customs = zone?.customs ?? shipping?.countries[destination.country?.trim()]?.customs ?? false

  let shippingTotal = 0
  let shippingService: string | null = null
  let shippingPending = false
  if (!zone) shippingPending = true
  else if (zone.free_over_eur != null && itemsTotal >= zone.free_over_eur) shippingService = 'Grátis'
  else {
    const postal = shipping!.zones[postalZoneFor(shipping!, destination, code) ?? '']
    const options = [zone, postal]
      .filter((z): z is ShippingZone => !!z)
      .map(z => shippingCost(z, weightKg, shipping!.vatPct, shipping!.roundUpTo))
      .filter((c): c is { price: number; service: string } => !!c)
      .sort((a, b) => a.price - b.price)
    const c = options[0]
    if (c) { shippingTotal = c.price; shippingService = c.service }
    else shippingPending = true
  }

  return {
    lines: priced,
    subtotal,
    promoSavings,
    couponDiscount,
    itemsTotal,
    shipping: shippingTotal,
    shippingPending,
    shippingZone: zone?.name ?? null,
    shippingService,
    customs,
    weightKg,
    total: round2(itemsTotal + shippingTotal),
    priceCheck: review ? 'review' : 'ok',
  }
}
