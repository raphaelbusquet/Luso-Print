// Produtos da loja para sugerir no "Novo pedido" do admin (preenche preço e foto).
import { ALL_SHOP_PRODUCTS } from '../../data/shop'
import { BUSINESS_SOLUTIONS } from '../../data/empresas'
import { BEAUTY_CART_IDS, NAIL_KIT_PRICES, nailKitProductId, type NailKitId, type NailKitSize } from '../../data/nail-kit'

export type CatalogEntry = { productId: string; name: string; price: number; img?: string }

const NAIL_KIT_NAMES: Record<NailKitId, string> = { master: 'Kit Master', pro: 'Kit Pro', basic: 'Kit Basic' }
const NAIL_KIT_IMG = '/assets/empresas/IMG_3584-kit-nail-fundo-infinito.png'

function build(): CatalogEntry[] {
  const list: CatalogEntry[] = []
  for (const s of BUSINESS_SOLUTIONS) {
    if (!(BEAUTY_CART_IDS as readonly string[]).includes(s.id) || !('price' in s) || typeof s.price !== 'number') continue
    const price = 'promotionalPrice' in s && typeof s.promotionalPrice === 'number' ? s.promotionalPrice : s.price
    list.push({ productId: s.id, name: s.title, price, img: s.image })
  }
  for (const [kit, sizes] of Object.entries(NAIL_KIT_PRICES) as [NailKitId, Partial<Record<NailKitSize, number | null>>][]) {
    for (const [size, price] of Object.entries(sizes)) {
      if (typeof price === 'number') list.push({ productId: nailKitProductId(kit, Number(size) as NailKitSize), name: `Kit Nail Instrutor — ${NAIL_KIT_NAMES[kit]} ${size} cm`, price, img: NAIL_KIT_IMG })
    }
  }
  for (const p of ALL_SHOP_PRODUCTS) list.push({ productId: p.id, name: p.name, price: p.price, img: p.img })
  // Um nome = uma sugestão (o primeiro ganha).
  const seen = new Set<string>()
  return list.filter(e => !seen.has(e.name) && seen.add(e.name))
}

export const ADMIN_CATALOG = build()
export const findCatalogEntry = (name: string) => ADMIN_CATALOG.find(e => e.name === name.trim())
