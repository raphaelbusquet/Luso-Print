// Cores guardadas como "#RRGGBB" ou várias separadas por vírgula (filamento multicor: Silk Dual, Gradient…).

/** Fundo CSS: a cor, ou um gradiente se tiver várias. */
export const colorBg = (hex: string) => (hex.includes(',') ? `linear-gradient(135deg, ${hex.split(',').join(', ')})` : hex)

/** Cor clara (precisa de contorno para se ver no fundo creme). Usa a primeira se houver várias. */
export const isLight = (hex: string) => {
  const n = parseInt(hex.replace(/^.*?#/, '').slice(0, 6), 16)
  return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 > 200
}
