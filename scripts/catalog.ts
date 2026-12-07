// Gera o catálogo público (/catalog.json) a partir de src/data/catalog.ts (lista única de produtos).
// O checkout (supabase/functions/checkout) confere os preços do cesto contra este ficheiro, usa os pesos
// nos portes e copia a lista para a tabela `products` do banco (aba Produtos do admin).
import { siteProducts } from '../src/data/catalog'
import {
  BLACK_FRIDAY_WINDOW, DEFAULT_PERCENTAGE_TO_PAY,
  blackFridayKnownIds, blackFridayPercentToPay,
} from '../src/lib/blackFriday'

export type CatalogProduct = {
  id: string; name: string; price: number; img: string | null; category: string; weight_g: number
  universo_id: string | null; description: string | null; images: string[]; tag: string | null; edit_price: boolean
}

export type Catalog = {
  generatedAt: string
  prices: Record<string, number>
  promo: { from: string; to: string; defaultPct: number; pct: Record<string, number> }
  weights: Record<string, number> // gramas com embalagem (portes CTT)
  products: CatalogProduct[]
}

export function buildCatalog(): Catalog {
  const list = siteProducts()
  const prices: Record<string, number> = {}
  const weights: Record<string, number> = {}
  for (const p of list) { prices[p.id] = p.price; weights[p.id] = p.weightG }

  // Promoção por produto; as variantes seguem o produto de base.
  const pct: Record<string, number> = {}
  for (const id of new Set([...Object.keys(prices), ...blackFridayKnownIds()])) {
    const base = list.find(p => p.id === id)?.baseId ?? id
    const v = blackFridayPercentToPay(base)
    if (v !== DEFAULT_PERCENTAGE_TO_PAY) pct[id] = v
  }

  return {
    generatedAt: new Date().toISOString(),
    prices,
    weights,
    promo: { ...BLACK_FRIDAY_WINDOW, defaultPct: DEFAULT_PERCENTAGE_TO_PAY, pct },
    products: list.map(p => ({
      id: p.id, name: p.name, price: p.price, img: p.img ?? null, category: p.category, weight_g: p.weightG,
      universo_id: p.universoId ?? null, description: p.description ?? null, images: p.images ?? (p.img ? [p.img] : []),
      tag: p.tag ?? null, edit_price: !!p.editPrice,
    })),
  }
}
