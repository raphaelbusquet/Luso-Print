// Paleta oficial Bambu por material, ordenada por tom.
import { BAMBU_COLORS, type BambuColor } from './bambuColors'

const rgb = (hex: string) => {
  const n = parseInt(hex.replace('#', '').slice(0, 6), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255] as const
}

function hsl(hex: string) {
  const [r, g, b] = rgb(hex).map(v => v / 255)
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2
  if (max === min) return { h: 0, s: 0, l }
  const d = max - min
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  const h = max === r ? ((g - b) / d + (g < b ? 6 : 0)) : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return { h: h * 60, s, l }
}

// "PLA Mate" no site = "PLA Matte" na Bambu.
const norm = (s: string) => s.toLowerCase().replace(/\bmate\b/, 'matte').replace(/\s+/g, ' ').trim()

/** Cores Bambu do material escolhido (vazio se a Bambu não tiver esse tipo). */
export function bambuFor(material: string): BambuColor[] {
  const m = norm(material)
  return BAMBU_COLORS.filter(c => norm(c.type) === m)
    .sort((a, b) => hsl(a.hex[0]).h - hsl(b.hex[0]).h || hsl(a.hex[0]).l - hsl(b.hex[0]).l)
}

/** Fundo CSS de uma cor (gradiente para as bobinas multicor). */
export const swatch = (hex: string[]) => (hex.length > 1 ? `linear-gradient(135deg, ${hex.join(', ')})` : hex[0])
