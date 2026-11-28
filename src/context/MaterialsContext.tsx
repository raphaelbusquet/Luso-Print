import { translate as t } from '../i18n/translate'
import { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { MATERIALS } from '../data/materials'
import { VISUAL_COLORS } from '../data/shop'

type Row = { material: string; color: string; available: boolean }
export type ColorDef = { name: string; hex: string }

// Reserva caso as tabelas não carreguem (mesmos valores do seed da migration).
const FALLBACK_MATERIALS: string[] = [...MATERIALS]
const FALLBACK_COLORS: ColorDef[] = VISUAL_COLORS

type MaterialsCtx = {
  isColorAvailable: (color: string, materials: string[]) => boolean
  setAvailable: (material: string, color: string, available: boolean) => Promise<void>
  rows: Row[]
  loading: boolean
  materials: string[]
  colors: ColorDef[]
  addMaterial: (name: string) => Promise<string | null>
  addColor: (name: string, hex: string) => Promise<string | null>
}

const Ctx = createContext<MaterialsCtx>({
  isColorAvailable: () => true,
  setAvailable: async () => {},
  rows: [],
  loading: true,
  materials: FALLBACK_MATERIALS,
  colors: FALLBACK_COLORS,
  addMaterial: async () => null,
  addColor: async () => null,
})

export function useMaterials() { return useContext(Ctx) }

export function MaterialsProvider({ children }: { children: React.ReactNode }) {
  const [rows, setRows] = useState<Row[]>([])
  const [loading, setLoading] = useState(true)
  const [materials, setMaterials] = useState<string[]>(FALLBACK_MATERIALS)
  const [colors, setColors] = useState<ColorDef[]>(FALLBACK_COLORS)

  useEffect(() => {
    supabase.from('materials').select('name').order('sort').order('created_at').then(({ data }) => {
      if (data?.length) setMaterials(data.map(m => m.name))
    })
    supabase.from('colors').select('name,hex').order('sort').order('created_at').then(({ data }) => {
      if (data?.length) setColors(data)
    })
    supabase.from('material_colors').select('*').then(({ data }) => {
      if (data) setRows(data)
      setLoading(false)
    })

    const channel = supabase
      .channel('material_colors_changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'material_colors' }, payload => {
        if (payload.eventType === 'UPDATE') {
          const r = payload.new as Row
          setRows(prev => prev.map(row =>
            row.material === r.material && row.color === r.color ? r : row
          ))
        }
        if (payload.eventType === 'INSERT') {
          setRows(prev => [...prev, payload.new as Row])
        }
      })
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [])

  const map: Record<string, Record<string, boolean>> = {}
  for (const r of rows) {
    if (!map[r.material]) map[r.material] = {}
    map[r.material][r.color] = r.available
  }

  function isColorAvailable(color: string, materials: string[]): boolean {
    if (loading || rows.length === 0) return true
    return materials.some(mat => map[mat]?.[color] !== false)
  }

  async function setAvailable(material: string, color: string, available: boolean) {
    await supabase.from('material_colors').upsert({ material, color, available })
    setRows(prev => {
      const exists = prev.find(r => r.material === material && r.color === color)
      if (exists) return prev.map(r => r.material === material && r.color === color ? { ...r, available } : r)
      return [...prev, { material, color, available }]
    })
  }

  // Devolvem mensagem de erro ou null.
  async function addMaterial(raw: string) {
    const name = raw.trim().replace(/\s+/g, ' ')
    if (!name || name.length > 40) return 'Indique um nome (até 40 caracteres).'
    if (materials.some(m => m.toLowerCase() === name.toLowerCase())) return 'Esse material já existe.'
    const { error } = await supabase.from('materials').insert({ name, sort: (materials.length + 1) * 10 })
    if (error) return error.message
    setMaterials(prev => [...prev, name])
    return null
  }

  async function addColor(raw: string, hex: string) {
    const name = raw.trim().toLowerCase().replace(/\s+/g, ' ')
    if (!name || name.length > 30) return 'Indique um nome (até 30 caracteres).'
    if (!/^#[0-9a-f]{6}$/i.test(hex)) return 'Cor inválida.'
    if (colors.some(c => c.name === name)) return 'Essa cor já existe.'
    const { error } = await supabase.from('colors').insert({ name, hex: hex.toUpperCase(), sort: (colors.length + 1) * 10 })
    if (error) return error.message
    setColors(prev => [...prev, { name, hex: hex.toUpperCase() }])
    return null
  }

  return <Ctx.Provider value={{ isColorAvailable, setAvailable, rows, loading, materials, colors, addMaterial, addColor }}>{t(children)}</Ctx.Provider>
}
