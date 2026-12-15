// Produtos da loja com as alterações feitas no admin (aba Produtos) por cima da lista do código:
// preço, descrição, fotos e cores corrigidos, e produtos novos criados no admin (só existem no banco).
// A loja abre logo com a lista do código (ou a última cópia guardada) e atualiza quando o banco responde.
import { useSyncExternalStore } from 'react'
import { supabase } from './supabase'
import { ALL_SHOP_PRODUCTS, type ShopProduct, type ColorOption } from '../data/shop'

export type LiveRow = {
  id: string
  source: 'site' | 'admin'
  name: string
  price: number
  universo_id: string | null
  description: string | null
  images: string[] | null
  tag: string | null
  edit_price: boolean
  price_override: number | null
  description_override: string | null
  images_override: string[] | null
  color_options: ColorOption[] | null // cores escolhidas no admin (null = as do código)
  created_at: string
}

const CACHE_KEY = 'lp_products_live'
const COLUMNS = 'id,source,name,price,universo_id,description,images,tag,edit_price,price_override,description_override,images_override,color_options,created_at'

function readCache(): LiveRow[] {
  try { return JSON.parse(localStorage.getItem(CACHE_KEY) ?? '[]') as LiveRow[] } catch { return [] }
}

export function applyLiveRows(base: ShopProduct[], rows: LiveRow[]): ShopProduct[] {
  const byId = new Map(rows.map(r => [r.id, r]))
  const edited = base.map(p => {
    const r = byId.get(p.id)
    if (!r || r.source !== 'site') return p
    const imgs = r.images_override?.length ? r.images_override : null
    return {
      ...p,
      price: r.edit_price && r.price_override != null ? Number(r.price_override) : p.price,
      description: r.description_override?.trim() ? r.description_override : p.description,
      ...(imgs ? { img: imgs[0], imgs } : {}),
      ...(r.color_options?.length ? { colorOptions: r.color_options } : {}),
    }
  })
  const known = new Set(base.map(p => p.id))
  const created: ShopProduct[] = rows
    .filter(r => r.source === 'admin' && r.universo_id && !known.has(r.id))
    .sort((a, b) => b.created_at.localeCompare(a.created_at)) // mais recentes primeiro
    .map(r => ({
      id: r.id,
      name: r.name,
      price: Number(r.price),
      universoId: r.universo_id!,
      description: r.description ?? undefined,
      img: r.images?.[0] ?? '/assets/brand/lusoprint-logo.webp',
      imgs: r.images?.length ? r.images : undefined,
      tag: r.tag ?? undefined,
      color: 'Natural',
      dominantColors: [],
      colorOptions: r.color_options?.length ? r.color_options : undefined,
    }))
  return [...created, ...edited]
}

let rows = readCache()
let snapshot = applyLiveRows(ALL_SHOP_PRODUCTS, rows)
let rowsById = new Map(rows.map(r => [r.id, r]))
let requested = false
const listeners = new Set<() => void>()

async function load() {
  // Só interessam linhas com alguma coisa do admin; o resto já está no código.
  const { data, error } = await supabase.from('products').select(COLUMNS).eq('active', true)
    .or('source.eq.admin,price_override.not.is.null,description_override.not.is.null,images_override.not.is.null,color_options.not.is.null')
  if (error || !data) return
  rows = data as LiveRow[]
  try { localStorage.setItem(CACHE_KEY, JSON.stringify(rows)) } catch { /* sem storage */ }
  snapshot = applyLiveRows(ALL_SHOP_PRODUCTS, rows)
  rowsById = new Map(rows.map(r => [r.id, r]))
  listeners.forEach(l => l())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  if (!requested) { requested = true; void load() }
  return () => { listeners.delete(listener) }
}

/** Lista completa da loja (código + alterações do admin). */
export function useShopProducts(): ShopProduct[] {
  return useSyncExternalStore(subscribe, () => snapshot, () => snapshot)
}

/** Alterações do admin por id (para páginas fora da loja, como a Beauty). */
export function useLiveRows(): Map<string, LiveRow> {
  return useSyncExternalStore(subscribe, () => rowsById, () => rowsById)
}

/** Para o admin: depois de guardar, a loja aberta noutro separador vê na próxima visita; aqui atualiza já. */
export function refreshShopProducts() { requested = true; void load() }
