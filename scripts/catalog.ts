// Gera o catálogo público de preços (/catalog.json) a partir dos dados da loja.
// O checkout no servidor (supabase/functions/create-order) confere os preços do cesto
// contra este ficheiro, que é publicado junto com o site a cada deploy.
import { ALL_SHOP_PRODUCTS } from '../src/data/shop'
import { PRODUCTS } from '../src/data'
import { WEIGHT_BY_PRODUCT_G, WEIGHT_BY_UNIVERSO_G, DEFAULT_WEIGHT_G } from '../src/data/weights'
import { BUSINESS_SOLUTIONS } from '../src/data/empresas'
import {
  BEAUTY_CART_IDS, NAIL_KIT_PRICES, NAIL_KIT_EXTRA_BIT_PRICE, NAIL_KIT_PERSONALIZATION_PRICE,
  nailKitProductId, NAIL_KIT_EXTRA_BIT_ID, NAIL_KIT_PERSONALIZATION_ID, type NailKitId, type NailKitSize,
} from '../src/data/nail-kit'
import {
  BLACK_FRIDAY_WINDOW, DEFAULT_PERCENTAGE_TO_PAY,
  blackFridayKnownIds, blackFridayPercentToPay,
} from '../src/lib/blackFriday'

export type Catalog = {
  generatedAt: string
  prices: Record<string, number>
  promo: { from: string; to: string; defaultPct: number; pct: Record<string, number> }
  weights: Record<string, number> // gramas com embalagem (portes CTT)
}

export function buildCatalog(): Catalog {
  const prices: Record<string, number> = {}
  for (const p of PRODUCTS) prices[p.id] = p.price
  for (const p of ALL_SHOP_PRODUCTS) prices[p.id] = p.price // a loja tem prioridade
  // Beauty & Formação: preço de venda (promocional, se houver), versões do Kit Nail e extras.
  for (const s of BUSINESS_SOLUTIONS) {
    if (!(BEAUTY_CART_IDS as readonly string[]).includes(s.id) || !('price' in s) || typeof s.price !== 'number') continue
    prices[s.id] = 'promotionalPrice' in s && typeof s.promotionalPrice === 'number' ? s.promotionalPrice : s.price
  }
  for (const [kit, sizes] of Object.entries(NAIL_KIT_PRICES) as [NailKitId, Partial<Record<NailKitSize, number | null>>][]) {
    for (const [size, price] of Object.entries(sizes)) if (typeof price === 'number') prices[nailKitProductId(kit, Number(size) as NailKitSize)] = price
  }
  prices[NAIL_KIT_EXTRA_BIT_ID] = NAIL_KIT_EXTRA_BIT_PRICE
  prices[NAIL_KIT_PERSONALIZATION_ID] = NAIL_KIT_PERSONALIZATION_PRICE

  const pct: Record<string, number> = {}
  for (const id of new Set([...Object.keys(prices), ...blackFridayKnownIds()])) {
    const v = blackFridayPercentToPay(id)
    if (v !== DEFAULT_PERCENTAGE_TO_PAY) pct[id] = v
  }

  const weights: Record<string, number> = {}
  for (const id of Object.keys(prices)) weights[id] = DEFAULT_WEIGHT_G
  for (const p of ALL_SHOP_PRODUCTS) weights[p.id] = WEIGHT_BY_UNIVERSO_G[p.universoId] ?? DEFAULT_WEIGHT_G
  for (const id of Object.keys(prices)) if (id.startsWith('kit-nail-') && !(id in WEIGHT_BY_PRODUCT_G)) weights[id] = 600 // kits Nail
  for (const [id, g] of Object.entries(WEIGHT_BY_PRODUCT_G)) if (id in prices) weights[id] = g

  return {
    generatedAt: new Date().toISOString(),
    prices,
    weights,
    promo: { ...BLACK_FRIDAY_WINDOW, defaultPct: DEFAULT_PERCENTAGE_TO_PAY, pct },
  }
}
