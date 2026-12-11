export const NAIL_KIT_EXTRA_BIT_ID = 'kit-nail-broca-extra'
export const NAIL_KIT_PERSONALIZATION_ID = 'kit-nail-personalizacao'
export const NAIL_KIT_PERSONALIZATION_PRICE = 10

export function isNailKitAddon(productId?: string): boolean {
  return productId === NAIL_KIT_EXTRA_BIT_ID || productId === NAIL_KIT_PERSONALIZATION_ID
}
