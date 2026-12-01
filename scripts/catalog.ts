// Gera o catálogo público de preços (/catalog.json) a partir dos dados da loja.
// O checkout no servidor (supabase/functions/create-order) confere os preços do cesto
// contra este ficheiro, que é publicado junto com o site a cada deploy.
import { ALL_SHOP_PRODUCTS } from '../src/data/shop'
import { PRODUCTS } from '../src/data'
import { WEIGHT_BY_PRODUCT_G, WEIGHT_BY_UNIVERSO_G, DEFAULT_WEIGHT_G } from '../src/data/weights'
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

  const pct: Record<string, number> = {}
  for (const id of new Set([...Object.keys(prices), ...blackFridayKnownIds()])) {
    const v = blackFridayPercentToPay(id)
    if (v !== DEFAULT_PERCENTAGE_TO_PAY) pct[id] = v
  }

  const weights: Record<string, number> = {}
  for (const id of Object.keys(prices)) weights[id] = DEFAULT_WEIGHT_G
  for (const p of ALL_SHOP_PRODUCTS) weights[p.id] = WEIGHT_BY_UNIVERSO_G[p.universoId] ?? DEFAULT_WEIGHT_G
  for (const [id, g] of Object.entries(WEIGHT_BY_PRODUCT_G)) if (id in prices) weights[id] = g

  return {
    generatedAt: new Date().toISOString(),
    prices,
    weights,
    promo: { ...BLACK_FRIDAY_WINDOW, defaultPct: DEFAULT_PERCENTAGE_TO_PAY, pct },
  }
}
