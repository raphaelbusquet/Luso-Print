// Lista única de tudo o que se pode pôr no cesto: loja, Beauty, Natal e variantes com preço próprio.
// Daqui saem o /catalog.json (preços que o checkout confere + pesos) e a tabela `products` no banco.
// `baseId` liga uma variante ao produto da loja (para promoções por produto).
import { ALL_SHOP_PRODUCTS } from './shop'
import { PRODUCTS } from './index'
import { BUSINESS_SOLUTIONS, KEYCHAIN_PACKS, isKeychainPackProduct, keychainPackVariant } from './empresas'
import { FUNKO_OPTIONS } from './funko'
import { ALL_NATAL_ITEMS } from './natal'
import {
  BEAUTY_CART_IDS, NAIL_KIT_PRICES, NAIL_KIT_EXTRA_BIT_PRICE, NAIL_KIT_PERSONALIZATION_PRICE,
  nailKitProductId, NAIL_KIT_EXTRA_BIT_ID, NAIL_KIT_PERSONALIZATION_ID, type NailKitId, type NailKitSize,
} from './nail-kit'
import { WEIGHT_BY_PRODUCT_G, WEIGHT_BY_UNIVERSO_G, DEFAULT_WEIGHT_G } from './weights'

export type SiteProduct = {
  id: string
  name: string
  price: number
  img?: string
  category: string
  weightG: number
  baseId?: string
  // Só produtos com cartão na loja: o admin pode mudar descrição e fotos (e o preço, se editPrice).
  universoId?: string
  description?: string
  images?: string[]
  tag?: string
  editPrice?: boolean
}

// Preço com regras próprias no código (variantes/tamanhos): no admin só se mudam descrição e fotos.
const PRICE_IN_CODE = new Set(['familia-funko'])

const CATEGORY: Record<string, string> = {
  bebes: 'Bebés & Crianças', cozinha: 'Cozinha', mamaes: 'Família', deco: 'Decoração', sala: 'Sala',
  escrit: 'Escritório', organiz: 'Organização', quarto: 'Quarto', pets: 'Pets',
}
const NAIL_KIT_NAMES: Record<NailKitId, string> = { master: 'Kit Master', pro: 'Kit Pro', basic: 'Kit Basic' }
const NAIL_KIT_IMG = '/assets/empresas/IMG_3584-kit-nail-fundo-infinito.webp'

const weightFor = (id: string, fallback: number) => WEIGHT_BY_PRODUCT_G[id] ?? fallback

export function siteProducts(): SiteProduct[] {
  const list: SiteProduct[] = []
  const add = (p: SiteProduct) => { if (!list.some(x => x.id === p.id)) list.push(p) }

  // Loja (tem prioridade sobre a lista antiga da página inicial)
  for (const p of ALL_SHOP_PRODUCTS) {
    if (p.quoteOnly || p.comingSoon || p.universoId === 'natal') continue // Natal: ids reais do cesto mais abaixo
    add({
      id: p.id, name: p.name, price: p.price, img: p.img, category: CATEGORY[p.universoId] ?? p.universoId,
      weightG: weightFor(p.id, WEIGHT_BY_UNIVERSO_G[p.universoId] ?? DEFAULT_WEIGHT_G),
      universoId: p.universoId, description: p.description, images: [...new Set(p.imgs ?? [p.img])], tag: p.tag,
      editPrice: !p.priceFrom && !PRICE_IN_CODE.has(p.id),
    })
  }
  // Funko: um preço por número de pessoas
  const funko = ALL_SHOP_PRODUCTS.find(p => p.id === 'familia-funko')
  if (funko) {
    for (const o of FUNKO_OPTIONS) {
      add({ id: `familia-funko-${o.people}p`, name: `${funko.name} — ${o.people} ${o.people === 1 ? 'pessoa' : 'pessoas'}`, price: o.price, img: funko.img, category: 'Família', weightG: weightFor('familia-funko', 300 + 100 * o.people), baseId: 'familia-funko' })
    }
  }
  // Letreiro personalizado (desenho guardado no perfil)
  add({ id: 'letreiro-custom-15', name: 'Letreiro personalizado — 15 cm', price: 29, category: 'Bebés & Crianças', weightG: 300 })
  add({ id: 'letreiro-custom-23', name: 'Letreiro personalizado — 23 cm', price: 35, category: 'Bebés & Crianças', weightG: 400 })
  // Beauty & Formação
  for (const s of BUSINESS_SOLUTIONS) {
    if (!(BEAUTY_CART_IDS as readonly string[]).includes(s.id) || !('price' in s) || typeof s.price !== 'number') continue
    const price = 'promotionalPrice' in s && typeof s.promotionalPrice === 'number' ? s.promotionalPrice : s.price
    const img = s.image
    add({
      id: s.id, name: s.title, price, img, category: 'Beauty & Formação', weightG: weightFor(s.id, DEFAULT_WEIGHT_G),
      // 'beauty' não é secção da loja: só marca que tem página própria (descrição e fotos editáveis no admin).
      universoId: 'beauty', description: s.description, images: 'images' in s && s.images ? [...s.images] : [img], editPrice: true,
    })
  }
  for (const [kit, sizes] of Object.entries(NAIL_KIT_PRICES) as [NailKitId, Partial<Record<NailKitSize, number | null>>][]) {
    for (const [size, price] of Object.entries(sizes)) {
      if (typeof price !== 'number') continue
      const id = nailKitProductId(kit, Number(size) as NailKitSize)
      add({ id, name: `Kit Nail Instrutor — ${NAIL_KIT_NAMES[kit]} ${size} cm`, price, img: NAIL_KIT_IMG, category: 'Beauty & Formação', weightG: weightFor(id, 600), editPrice: true })
    }
  }
  add({ id: NAIL_KIT_EXTRA_BIT_ID, name: 'Kit Nail — broca extra', price: NAIL_KIT_EXTRA_BIT_PRICE, category: 'Beauty & Formação', weightG: weightFor(NAIL_KIT_EXTRA_BIT_ID, 20), editPrice: true })
  add({ id: NAIL_KIT_PERSONALIZATION_ID, name: 'Kit Nail — personalização (nome ou logótipo)', price: NAIL_KIT_PERSONALIZATION_PRICE, category: 'Beauty & Formação', weightG: weightFor(NAIL_KIT_PERSONALIZATION_ID, 1), editPrice: false })
  for (const product of BUSINESS_SOLUTIONS.filter(product => isKeychainPackProduct(product.id))) {
    for (const pack of KEYCHAIN_PACKS) {
      for (const withNfc of [false, true]) {
        for (const withPackaging of [false, true]) {
          const variant = keychainPackVariant(product.id, pack, withNfc, withPackaging)
          add({
            ...variant,
            name: `${product.title} — ${pack.quantity} unidades · ${withNfc ? 'Com tag NFC' : 'Sem tag NFC'} · ${withPackaging ? 'Com embalagem individual' : 'Sem embalagem individual'}`,
            img: product.image,
            category: 'A sua marca em destaque',
            weightG: weightFor(variant.id, DEFAULT_WEIGHT_G),
            baseId: product.id,
          })
        }
      }
    }
  }
  // Natal
  for (const n of ALL_NATAL_ITEMS) add({ id: n.id, name: n.name, price: n.price, img: n.img, category: 'Natal', weightG: weightFor(n.id, n.weightG) })
  // Lista antiga da página inicial (ids que ainda podem estar em cestos guardados)
  for (const p of PRODUCTS) add({ id: p.id, name: p.name, price: p.price, img: p.img, category: 'Destaques (antigos)', weightG: weightFor(p.id, DEFAULT_WEIGHT_G) })
  return list
}
