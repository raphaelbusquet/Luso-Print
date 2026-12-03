// Preços do Kit Nail Instrutor (usados pela página e pelo catálogo que o checkout confere).
export const NAIL_KIT_SIZES = [15, 20] as const
export type NailKitSize = typeof NAIL_KIT_SIZES[number]
export type NailKitId = 'master' | 'pro' | 'basic'

export const NAIL_KIT_PRICES: Record<NailKitId, Partial<Record<NailKitSize, number | null>>> = {
  master: { 20: 109, 15: 89 },
  pro: { 20: 99 },
  basic: { 20: 59 },
}
export const NAIL_KIT_EXTRA_BIT_PRICE = 7
export const NAIL_KIT_PERSONALIZATION_PRICE = 10

// Ids das linhas no cesto (o servidor confere o preço de cada uma).
export const nailKitProductId = (kit: NailKitId, size: NailKitSize) => `kit-nail-${kit}-${size}`
export const NAIL_KIT_EXTRA_BIT_ID = 'kit-nail-broca-extra'
export const NAIL_KIT_PERSONALIZATION_ID = 'kit-nail-personalizacao'

// Produtos Beauty com preço fixo que se compram pelo cesto.
export const BEAUTY_CART_IDS = ['kit-3d-standard', 'kit-concova-convexa', 'kit-pedi-instrutor', 'kit-podologia', 'organizador-atendimento-f1'] as const
