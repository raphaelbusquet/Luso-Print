export const F1_PRODUCT_ID = 'organizador-atendimento-f1'
export const F1_BULK_MINIMUM = 11
export const F1_BULK_PRICE = 11.80

export function f1UnitPrice(regularPrice: number, quantity: number) {
  return quantity >= F1_BULK_MINIMUM ? Math.min(regularPrice, F1_BULK_PRICE) : regularPrice
}

export function f1Quantity(lines: readonly { productId?: string; qty: number }[]) {
  return lines.reduce((quantity, line) => line.productId === F1_PRODUCT_ID ? quantity + line.qty : quantity, 0)
}
