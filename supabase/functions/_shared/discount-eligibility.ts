import { isNailKitAddon } from './nail-kit-addons.ts'

export function isDiscountedNfcPack(productId?: string): boolean {
  return /^chaveiros-lote-(50|100)-nfc(-embalado)?$/.test(productId ?? '')
}

export function acceptsAdditionalDiscount(productId?: string): boolean {
  return !isNailKitAddon(productId) && !isDiscountedNfcPack(productId)
}
