// Produtos de Natal: id, nome, preço e foto usados no cesto e no catálogo que o checkout confere.
// Ao mudar um preço aqui, atualize também o texto da página correspondente (src/components/sections/Natal*.tsx).

const N = '/assets/products/natal'

export type NatalItem = { id: string; name: string; price: number; img: string; weightG: number }

export const NATAL_ARVORE_VELA: NatalItem = { id: 'natal-arvore-vela-15', name: 'Árvore de Natal para Vela — 15 cm', price: 6.49, img: `${N}/arvore-natal-vela-1.png`, weightG: 200 }
export const NATAL_GRINCH: NatalItem = { id: 'natal-suporte-parede-grinch', name: 'Suporte de Parede Grinch', price: 26, img: `${N}/suporte-parede-grinch.png`, weightG: 450 }
export const NATAL_PLACA: NatalItem = { id: 'natal-placa-feliz-natal', name: 'Placa Feliz Natal', price: 8.49, img: `${N}/placa-feliz-natal-2.png`, weightG: 200 }
export const NATAL_PRESEPIO: NatalItem = { id: 'natal-presepio', name: 'Presépio de Natal', price: 16, img: `${N}/presepio-1.png`, weightG: 350 }
export const NATAL_ORNAMENTOS: NatalItem = { id: 'natal-ornamentos-arvore-pack-10', name: 'Ornamentos para Árvore de Natal — pack de 10 unidades', price: 10, img: `${N}/ornamentos-arvore-2.png`, weightG: 250 }
export const NATAL_BOLAS: NatalItem = { id: 'natal-bola-vazada-pack-10', name: 'Bola de Natal Vazada — pack de 10 unidades', price: 10, img: `${N}/bola-natal-vazada-1.png`, weightG: 300 }

export type NatalSize = { cm: number; label: string; price: number; weightG: number }

export const NATAL_MINI_ARVORE_SIZES: NatalSize[] = [
  { cm: 20, label: 'Maior', price: 15, weightG: 250 },
  { cm: 15, label: 'Média', price: 12, weightG: 200 },
  { cm: 10, label: 'Menor', price: 10, weightG: 150 },
]
export const natalMiniArvore = (s: NatalSize): NatalItem =>
  ({ id: `natal-mini-arvore-${s.cm}`, name: `Miniárvore de Natal — ${s.cm} cm`, price: s.price, img: `${N}/mini-arvore-atual-1.png`, weightG: s.weightG })

export const NATAL_PORTA_RETRATO_SIZES: NatalSize[] = [
  { cm: 15, label: 'Maior', price: 8, weightG: 200 },
  { cm: 9, label: 'Menor', price: 6, weightG: 150 },
]
export const natalPortaRetrato = (s: NatalSize): NatalItem =>
  ({ id: `natal-porta-retrato-arvore-${s.cm}`, name: `Porta-retrato Árvore de Natal — ${s.cm} cm`, price: s.price, img: `${N}/porta-retrato-arvore-1.png`, weightG: s.weightG })

export const ALL_NATAL_ITEMS: NatalItem[] = [
  NATAL_ARVORE_VELA, NATAL_GRINCH, NATAL_PLACA, NATAL_PRESEPIO, NATAL_ORNAMENTOS, NATAL_BOLAS,
  ...NATAL_MINI_ARVORE_SIZES.map(natalMiniArvore),
  ...NATAL_PORTA_RETRATO_SIZES.map(natalPortaRetrato),
]
