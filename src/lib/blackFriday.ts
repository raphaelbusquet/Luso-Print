import { ALL_SHOP_PRODUCTS } from '../data/shop'
import { PRODUCTS } from '../data'

// Janela da promoção (datas de Lisboa, inclusivas). O checkout no servidor lê estes
// valores do /catalog.json gerado no build, por isso basta mudar aqui.
export const BLACK_FRIDAY_WINDOW = { from: '2026-11-17', to: '2026-11-28' }

export function isBlackFridayActive() {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Lisbon', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date())
  const today = `${parts.find(p => p.type === 'year')?.value}-${parts.find(p => p.type === 'month')?.value}-${parts.find(p => p.type === 'day')?.value}`
  return today >= BLACK_FRIDAY_WINDOW.from && today <= BLACK_FRIDAY_WINDOW.to
}

const FAMILY_PRODUCT_IDS = new Set([
  'familia-funko', 'familia-estatua-familia', 'familia-estatua-fams2', 'estatua-familia', 'estatua-fams2',
])

const PRODUCT_CATEGORIES = new Map([
  ...PRODUCTS.map(product => [product.id, product.collection.toLowerCase()] as const),
  ...ALL_SHOP_PRODUCTS.map(product => [product.id, product.universoId] as const),
])

export const DEFAULT_PERCENTAGE_TO_PAY = 60

const PERCENTAGE_TO_PAY: Record<string, number> = {
  mamaes: 95,
  pets: 90,
  bebes: 75,
  'bebés': 75,
  'crianças': 75,
  cozinha: 75,
  organiz: 80,
  'organização': 80,
}

// Percentagem a pagar durante a promoção (sem olhar para a data).
export function blackFridayPercentToPay(productId?: string) {
  if (productId && FAMILY_PRODUCT_IDS.has(productId)) return 95
  const category = PRODUCT_CATEGORIES.get(productId ?? '') ?? ''
  return PERCENTAGE_TO_PAY[category] ?? DEFAULT_PERCENTAGE_TO_PAY
}

// Todos os ids com percentagem própria (para o catálogo do servidor).
export function blackFridayKnownIds() {
  return [...new Set([...FAMILY_PRODUCT_IDS, ...PRODUCT_CATEGORIES.keys()])]
}

export function blackFridayPrice(regularPrice: number, productId?: string) {
  if (!isBlackFridayActive()) return regularPrice
  return Math.round(regularPrice * blackFridayPercentToPay(productId)) / 100
}

export function blackFridayBusinessPrice(regularPrice: number) {
  return isBlackFridayActive() ? Math.round(regularPrice * 75) / 100 : regularPrice
}

export function blackFridayNailKitPrice(regularPrice: number, size: 15 | 20) {
  const percentageToPay = size === 15 ? 80 : 85
  return isBlackFridayActive() ? Math.round(regularPrice * percentageToPay) / 100 : regularPrice
}

export function blackFridayOff(regularPrice: number, salePrice: number) {
  if (salePrice >= regularPrice || regularPrice <= 0) return ''
  return `${Math.round(100 * (1 - salePrice / regularPrice))}% OFF · `
}

export function blackFridayPriceLabel(regularPrice: number, salePrice: number) {
  return `${blackFridayOff(regularPrice, salePrice)}€${salePrice.toFixed(2).replace('.', ',')}`
}
