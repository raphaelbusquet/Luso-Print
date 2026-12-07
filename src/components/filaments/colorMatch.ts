// Cor exata da bobina → família de cor do site (branco, verde…) e cores Bambu mais parecidas.
import { BAMBU_COLORS, type BambuColor } from './bambuColors'
import type { ColorDef } from './api'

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

function lab(hex: string) {
  const lin = (v: number) => { v /= 255; return v > 0.04045 ? ((v + 0.055) / 1.055) ** 2.4 : v / 12.92 }
  const [r, g, b] = rgb(hex).map(lin)
  const f = (t: number) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116)
  const x = f((r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047)
  const y = f(r * 0.2126 + g * 0.7152 + b * 0.0722)
  const z = f((r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883)
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)] as const
}

export function colorDistance(a: string, b: string) {
  const [l1, a1, b1] = lab(a), [l2, a2, b2] = lab(b)
  return Math.hypot(l1 - l2, a1 - a2, b1 - b2)
}

// Família pelo tom (as cores do site são tons pastel de mostruário, por isso não serve comparar hex com hex).
function familyByHue(hex: string): string {
  const { h, s, l } = hsl(hex)
  if (l >= 0.93) return 'branco'
  if (s < 0.13) return l < 0.22 ? 'preto' : l > 0.84 ? 'branco' : 'cinza'
  if (l < 0.12) return 'preto'
  if (h >= 12 && h < 55 && l >= 0.7 && s < 0.9) return 'bege'
  if (h >= 10 && h < 50 && ((l < 0.46 && s < 0.8) || s < 0.45)) return 'marrom'
  if (h < 12 || h >= 330) return l > 0.6 ? 'rosa' : 'vermelho'
  if (h < 40) return 'laranja'
  if (h < 62) return 'amarelo'
  if (h < 170) return 'verde'
  if (h < 245) return 'azul'
  if (h < 300) return 'lilás'
  return 'rosa'
}

/** Família do site para uma cor; se a família não existir na tabela `colors`, a mais próxima que existe. */
export function familyOf(hex: string, families: ColorDef[]): string {
  const guess = familyByHue(hex)
  if (families.some(f => f.name === guess)) return guess
  return [...families].sort((a, b) => colorDistance(hex, a.hex) - colorDistance(hex, b.hex))[0]?.name ?? guess
}

// "PLA Mate" no site = "PLA Matte" na Bambu.
const norm = (s: string) => s.toLowerCase().replace(/\bmate\b/, 'matte').replace(/\s+/g, ' ').trim()

/** Cores Bambu do material escolhido (vazio se a Bambu não tiver esse tipo). */
export function bambuFor(material: string): BambuColor[] {
  const m = norm(material)
  return BAMBU_COLORS.filter(c => norm(c.type) === m)
    .sort((a, b) => hsl(a.hex[0]).h - hsl(b.hex[0]).h || hsl(a.hex[0]).l - hsl(b.hex[0]).l)
}

/** As n cores Bambu mais parecidas (do material, ou de todos os PLA/PETG se o material não for Bambu). */
export function nearestBambu(hex: string, material: string, n = 4): BambuColor[] {
  const pool = bambuFor(material).length ? bambuFor(material) : BAMBU_COLORS.filter(c => /^(PLA|PETG)/.test(c.type))
  return [...pool].sort((a, b) => colorDistance(hex, a.hex[0]) - colorDistance(hex, b.hex[0])).slice(0, n)
}

/** Fundo CSS de uma cor (gradiente para as bobinas multicor). */
export const swatch = (hex: string[]) => (hex.length > 1 ? `linear-gradient(135deg, ${hex.join(', ')})` : hex[0])
