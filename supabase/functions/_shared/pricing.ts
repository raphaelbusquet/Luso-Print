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
}

export type Catalog = {
  generatedAt?: string
  prices: Record<string, number>
  promo: { from: string; to: string; defaultPct: number; pct: Record<string, number> }
}

export type PricedLine = CartLine & { unitPrice: number; lineTotal: number; verified: boolean }

export type Quote = {
  lines: PricedLine[]
  subtotal: number          // preços normais
  promoSavings: number      // desconto da promoção
  couponDiscount: number    // desconto do cupão
  itemsTotal: number        // produtos depois dos descontos
  shipping: number
  shippingPending: boolean  // portes a combinar (fora de Portugal ou sem tabela)
  total: number
  priceCheck: 'ok' | 'review'
}

export type ShippingRule = { flat: number | null; freeOver: number }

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
  }
  return null
}

export function quoteOrder(opts: {
  lines: CartLine[]
  catalog: Catalog | null
  now: Date
  couponPct: number
  country: string
  shipping: ShippingRule
}): Quote {
  const { lines, catalog, now, couponPct, country, shipping } = opts
  const today = lisbonDate(now)
  const promoActive = !!catalog && today >= catalog.promo.from && today <= catalog.promo.to

  let review = !catalog
  const priced: PricedLine[] = lines.map(l => {
    const known = l.productId && catalog ? catalog.prices[l.productId] : undefined
    // Nunca abaixo do preço de catálogo; variantes (tamanhos, temas) podem custar mais.
    const regular = known !== undefined ? Math.max(l.price, known) : l.price
    const verified = known !== undefined && Math.abs(known - l.price) < 0.005
    if (!verified) review = true
    const pct = promoActive ? (catalog!.promo.pct[l.productId ?? ''] ?? catalog!.promo.defaultPct) : 100
    const unitPrice = promoActive ? Math.round(regular * pct) / 100 : regular
    return { ...l, price: regular, unitPrice, lineTotal: round2(unitPrice * l.qty), verified }
  })

  const subtotal = round2(priced.reduce((s, l) => s + l.price * l.qty, 0))
  const discounted = priced.reduce((s, l) => s + l.unitPrice * l.qty, 0)
  const itemsTotal = couponPct > 0 ? Math.round(discounted * (1 - couponPct) * 100) / 100 : round2(discounted)
  const promoSavings = round2(subtotal - discounted)
  const couponDiscount = round2(discounted - itemsTotal)

  let shippingCost = 0
  let shippingPending = false
  if (!isPortugal(country)) shippingPending = true
  else if (itemsTotal >= shipping.freeOver) shippingCost = 0
  else if (shipping.flat == null) shippingPending = true
  else shippingCost = shipping.flat

  return {
    lines: priced,
    subtotal,
    promoSavings,
    couponDiscount,
    itemsTotal,
    shipping: shippingCost,
    shippingPending,
    total: round2(itemsTotal + shippingCost),
    priceCheck: review ? 'review' : 'ok',
  }
}
