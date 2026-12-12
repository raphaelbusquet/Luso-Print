import { acceptsAdditionalDiscount } from '../../supabase/functions/_shared/discount-eligibility.ts'
import { NAIL_KIT_PERSONALIZATION_ID, NAIL_KIT_PERSONALIZATION_PRICE } from '../../supabase/functions/_shared/nail-kit-addons.ts'
import { BIRTHDAY_COUPON_CODE, BIRTHDAY_EXPIRES_AT, birthdayCouponDiscount } from '../../supabase/functions/_shared/birthday-coupon.ts'
import { RETIRED_NATAL_PRODUCT_IDS } from '../data/natal'
import { KEYCHAIN_PACKS, KEYCHAIN_PACK_PRODUCT_IDS, keychainPackVariant } from '../data/empresas'
import { F1_PRODUCT_ID, f1Quantity, f1UnitPrice } from '../../supabase/functions/_shared/f1-pricing.ts'
import { translate as t } from '../i18n/translate'
import { createContext, useContext, useState, useEffect, ReactNode } from 'react'
import { supabase } from '../lib/supabase'

export type CartItem = {
  id: string
  name: string
  price: number
  regularPrice?: number
  qty: number
  productId?: string
  img?: string
  letraColorName?: string; letraHex?: string
  nomeColorName?: string;  nomeHex?: string
  size?: 15 | 23; mono?: boolean; previewUrl?: string
  note?: string
}

type CouponStatus = 'valid' | 'invalid' | 'used' | 'error'

type CartCtx = {
  items: CartItem[]
  addItem: (item: Omit<CartItem, 'id' | 'qty'>, qty?: number) => void
  removeItem: (id: string) => void
  updateQty: (id: string, qty: number) => void
  clearCart: () => void
  count: number
  total: number
  couponCode: string | null
  automaticCoupon: boolean
  discount: number
  finalTotal: number
  applyCoupon: (code: string) => Promise<CouponStatus>
  removeCoupon: () => void
  markCouponUsed: () => Promise<void>
}

const KEYCHAIN_VARIANT_PRICES = new Map(
  KEYCHAIN_PACK_PRODUCT_IDS.flatMap(productId => KEYCHAIN_PACKS.flatMap(pack => [
    keychainPackVariant(productId, pack, false, false),
    keychainPackVariant(productId, pack, false, true),
    keychainPackVariant(productId, pack, true, false),
    keychainPackVariant(productId, pack, true, true),
  ])).map(({ id, price }) => [id, price]),
)

const CartContext = createContext<CartCtx | null>(null)

export function CartProvider({ children }: { children: ReactNode }) {
  const [storedItems, setItems] = useState<CartItem[]>(() => {
    try {
      const stored: CartItem[] = JSON.parse(localStorage.getItem('lp_cart') ?? '[]')
      return stored
        .filter(item => !item.img?.startsWith('/assets/products/mundial/') && !RETIRED_NATAL_PRODUCT_IDS.has(item.productId ?? ''))
        .map(item => {
          const price = item.productId ? KEYCHAIN_VARIANT_PRICES.get(item.productId) : undefined
          return price === undefined ? item : { ...item, price }
        })
        .map(item => item.productId === NAIL_KIT_PERSONALIZATION_ID ? { ...item, price: NAIL_KIT_PERSONALIZATION_PRICE } : item)
        .map(item => item.productId === 'natal-bola-vazada-pack-10' ? { ...item, price: 10 } : item)
        .map(item => item.productId === 'natal-placa-feliz-natal' ? { ...item, price: 8.49 } : item)
    }
    catch { return [] }
  })
  const [manualCoupon, setCouponCode] = useState<string | null>(() => {
    const savedCode = localStorage.getItem('lp_coupon')
    return savedCode === BIRTHDAY_COUPON_CODE ? null : savedCode
  })
  const [manualDiscount, setDiscount] = useState(() => manualCoupon ? 0.1 : 0)
  const [automaticDiscount, setAutomaticDiscount] = useState(() => birthdayCouponDiscount())
  const automaticCoupon = automaticDiscount > 0
  const couponCode = automaticCoupon ? BIRTHDAY_COUPON_CODE : manualCoupon

  useEffect(() => {
    if (!automaticCoupon) return
    const timer = window.setTimeout(() => setAutomaticDiscount(0), Math.max(0, BIRTHDAY_EXPIRES_AT - Date.now()))
    return () => window.clearTimeout(timer)
  }, [automaticCoupon])

  useEffect(() => {
    localStorage.setItem('lp_cart', JSON.stringify(storedItems))
  }, [storedItems])

  useEffect(() => {
    if (manualCoupon) localStorage.setItem('lp_coupon', manualCoupon)
    else localStorage.removeItem('lp_coupon')
  }, [manualCoupon])

  const addItem = (item: Omit<CartItem, 'id' | 'qty'>, qty = 1) =>
    setItems(prev => {
      if (item.productId && !item.note) {
        const existing = prev.find(i => i.productId === item.productId)
        if (existing) return prev.map(i => i.id === existing.id ? { ...i, qty: i.qty + qty } : i)
      }
      return [...prev, { ...item, id: crypto.randomUUID(), qty }]
    })

  const removeItem = (id: string) =>
    setItems(prev => prev.filter(i => i.id !== id))

  const updateQty = (id: string, qty: number) => {
    if (qty <= 0) { removeItem(id); return }
    setItems(prev => prev.map(i => i.id === id ? { ...i, qty } : i))
  }

  const clearCart = () => setItems([])

  const applyCoupon = async (code: string): Promise<CouponStatus> => {
    const normalized = code.trim().toUpperCase()
    try {
      const { data, error } = await supabase.functions.invoke('coupon', {
        body: { action: 'check', code: normalized },
      })
      if (error || !data) return 'error'
      if (data.status === 'used') return 'used'
      if (data.status !== 'valid') return 'invalid'
      setCouponCode(normalized)
      setDiscount(typeof data.discount === 'number' ? data.discount : 0.1)
      return 'valid'
    } catch {
      return 'error'
    }
  }

  const removeCoupon = () => { setCouponCode(null); setDiscount(0) }

  const markCouponUsed = async () => {
    if (!couponCode || automaticCoupon) return
    await supabase.functions.invoke('coupon', { body: { action: 'redeem', code: couponCode } })
    removeCoupon()
  }

  const organizerQuantity = f1Quantity(storedItems)
  const items = storedItems.map(item => item.productId === F1_PRODUCT_ID
    ? { ...item, regularPrice: item.price, price: f1UnitPrice(item.price, organizerQuantity) }
    : item)
  const total = items.reduce((s, i) => s + i.price * i.qty, 0)
  const eligibleTotal = items.reduce((s, i) => s + (acceptsAdditionalDiscount(i.productId) ? i.price * i.qty : 0), 0)
  const discount = eligibleTotal > 0 ? (automaticCoupon ? automaticDiscount : manualDiscount) : 0
  const finalTotal = discount > 0 ? Math.round((total - eligibleTotal * discount) * 100) / 100 : total
  const count = items.reduce((s, i) => s + i.qty, 0)

  return (
    <CartContext.Provider value={{
      items, addItem, removeItem, updateQty, clearCart,
      count, total, couponCode, automaticCoupon, discount, finalTotal,
      applyCoupon, removeCoupon, markCouponUsed,
    }}>
      {t(children)}
    </CartContext.Provider>
  )
}

export function useCart() {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart must be used within CartProvider')
  return ctx
}
