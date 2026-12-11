export const BIRTHDAY_COUPON_CODE = 'VIVIANE27'

const BIRTHDAY_DISCOUNT = 0.25
// Fim de sábado, 12 de dezembro de 2026, no fuso de Lisboa (UTC em dezembro).
export const BIRTHDAY_EXPIRES_AT = Date.parse('2026-12-13T00:00:00Z')

export function birthdayCouponDiscount(now = Date.now()): number {
  return now < BIRTHDAY_EXPIRES_AT ? BIRTHDAY_DISCOUNT : 0
}
