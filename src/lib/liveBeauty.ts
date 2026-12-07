// Página Beauty & Formação com as alterações da aba Produtos do admin (preço, descrição, fotos)
// por cima de src/data/empresas.ts e dos preços do Kit Nail em src/data/nail-kit.ts.
import { useMemo } from 'react'
import { useLiveRows, type LiveRow } from './liveProducts'
import { BUSINESS_SOLUTIONS } from '../data/empresas'
import {
  NAIL_KIT_PRICES, NAIL_KIT_EXTRA_BIT_PRICE, NAIL_KIT_PERSONALIZATION_PRICE,
  NAIL_KIT_EXTRA_BIT_ID, NAIL_KIT_PERSONALIZATION_ID, nailKitProductId,
  type NailKitId, type NailKitSize,
} from '../data/nail-kit'

export type Solution = (typeof BUSINESS_SOLUTIONS)[number]

const priceOf = (r: LiveRow | undefined) => (r?.edit_price && r.price_override != null ? Number(r.price_override) : null)

export function applyBeautyRows(rows: Map<string, LiveRow>): Solution[] {
  return BUSINESS_SOLUTIONS.map(s => {
    const r = rows.get(s.id)
    if (!r || r.source !== 'site') return s
    const out: Record<string, unknown> = { ...s }
    const price = priceOf(r)
    if (price != null) {
      // Preço novo = preço de venda. Se havia promoção e o novo ainda é mais baixo que o normal, mantém o riscado.
      const regular = 'price' in s && typeof s.price === 'number' ? s.price : null
      if ('promotionalPrice' in s && regular != null && price < regular) out.promotionalPrice = price
      else { out.price = price; delete out.promotionalPrice }
    }
    if (r.description_override?.trim()) out.description = r.description_override
    if (r.images_override?.length) { out.image = r.images_override[0]; out.images = r.images_override }
    return out as Solution
  })
}

export function useBusinessSolutions(): Solution[] {
  const rows = useLiveRows()
  return useMemo(() => applyBeautyRows(rows), [rows])
}

export function useNailKitPrices() {
  const rows = useLiveRows()
  return useMemo(() => {
    const kit = (k: NailKitId, size: NailKitSize): number | null => {
      const base = NAIL_KIT_PRICES[k][size]
      if (typeof base !== 'number') return null
      return priceOf(rows.get(nailKitProductId(k, size))) ?? base
    }
    const all = (Object.keys(NAIL_KIT_PRICES) as NailKitId[])
      .flatMap(k => ([15, 20] as NailKitSize[]).map(size => kit(k, size)))
      .filter((n): n is number => n != null)
    return {
      kit,
      extraBit: priceOf(rows.get(NAIL_KIT_EXTRA_BIT_ID)) ?? NAIL_KIT_EXTRA_BIT_PRICE,
      personalization: priceOf(rows.get(NAIL_KIT_PERSONALIZATION_ID)) ?? NAIL_KIT_PERSONALIZATION_PRICE,
      from: Math.min(...all),
    }
  }, [rows])
}
