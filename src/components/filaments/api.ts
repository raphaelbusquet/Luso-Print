// Dados da app de filamentos (/filamentos): bobinas, movimentos e operações (funções no banco).
import { supabase } from '../../lib/supabase'
import { prepareImage } from '../../lib/prepareImage'
import { colorBg, isLight } from '../../lib/colorSwatch'

export { colorBg, isLight }

export type Spool = {
  id: string
  code: string
  material: string
  color: string
  color_label: string | null
  color_hex: string | null // cor exata (vírgulas se for multicor)
  brand: string
  initial_g: number
  remaining_g: number
  photo_url: string | null
  notes: string | null
  received_at: string
  finished_at: string | null
  label_printed_at?: string | null // etiqueta já foi para a impressão
}

export type Movement = {
  id: number
  kind: 'in' | 'use' | 'adjust' | 'finish'
  grams: number
  remaining_after: number
  note: string | null
  created_by: string | null
  created_at: string
}

export type ColorDef = { name: string; hex: string }

export const SITE = 'https://www.lusoprint.com'
export const spoolUrl = (code: string) => `${SITE}/filamentos/${code}`

// Lê o código de uma etiqueta: o QR tem o link completo; aceita também só "F0007".
export function codeFromScan(text: string): string | null {
  const m = text.trim().toUpperCase().match(/(?:FILAMENTOS\/)?(F\d{4,})\b/)
  return m ? m[1] : null
}

export async function loadAll() {
  const [spools, materials, colors, settings] = await Promise.all([
    supabase.from('filament_spools').select('*').order('received_at', { ascending: false }),
    supabase.from('materials').select('name').order('sort').order('created_at'),
    supabase.from('colors').select('name,hex').order('sort').order('created_at'),
    supabase.from('filament_settings').select('min_available_g').maybeSingle(),
  ])
  const error = spools.error ?? materials.error ?? colors.error
  return {
    error: error?.message ?? '',
    spools: (spools.data ?? []) as Spool[],
    materials: (materials.data ?? []).map(m => m.name as string),
    colors: (colors.data ?? []) as ColorDef[],
    minG: settings.data?.min_available_g ?? 100,
  }
}

export async function loadMovements(spoolId: string): Promise<Movement[]> {
  const { data } = await supabase.from('filament_movements').select('*').eq('spool_id', spoolId).order('id', { ascending: false }).limit(30)
  return (data ?? []) as Movement[]
}

export async function uploadPhoto(file: File): Promise<string> {
  const blob = await prepareImage(file, 1600, 900 * 1024)
  const ext = blob.type === 'image/png' ? 'png' : blob.type === 'image/webp' ? 'webp' : 'jpg'
  const path = `${new Date().toISOString().slice(0, 7)}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`
  const { error } = await supabase.storage.from('filament-photos').upload(path, blob, { contentType: blob.type, cacheControl: '31536000' })
  if (error) throw error
  return supabase.storage.from('filament-photos').getPublicUrl(path).data.publicUrl
}

export async function receive(input: {
  material: string; color: string; colorHex: string | null; grams: number; count: number
  brand: string; colorLabel: string; photoUrl: string | null; notes: string
}): Promise<Spool[]> {
  const { data, error } = await supabase.rpc('filament_receive', {
    p_material: input.material, p_color: input.color, p_color_hex: input.colorHex, p_grams: input.grams, p_count: input.count,
    p_brand: input.brand, p_color_label: input.colorLabel, p_photo_url: input.photoUrl, p_notes: input.notes,
  })
  if (error) throw error
  return (data ?? []) as Spool[]
}

export async function move(spoolId: string, op: { use?: number; set?: number; add?: number; finish?: boolean; note?: string }): Promise<Spool> {
  const { data, error } = await supabase.rpc('filament_move', {
    p_spool: spoolId, p_grams: op.use ?? null, p_set_remaining: op.set ?? null, p_finish: !!op.finish, p_note: op.note ?? null, p_add: op.add ?? null,
  })
  if (error) throw error
  return data as Spool
}

export async function updateColor(spoolId: string, c: { label: string; hex: string[] | null }): Promise<Spool> {
  // A cor nova entra sozinha na lista de cores do site (gatilho no banco).
  const label = c.label.trim()
  const { data, error } = await supabase.from('filament_spools')
    .update({ color: label, color_label: label, color_hex: c.hex?.join(',') ?? null, updated_at: new Date().toISOString() })
    .eq('id', spoolId).select('*').single()
  if (error) throw error
  return data as Spool
}


/** Marca as etiquetas como impressas (para o ecrã Etiquetas trazer só as que faltam). */
export async function markLabelsPrinted(ids: string[]): Promise<string> {
  const at = new Date().toISOString()
  const { error } = await supabase.from('filament_spools').update({ label_printed_at: at }).in('id', ids)
  return error ? '' : at
}

/** Fundo CSS da cor de uma bobina: a dela se houver, senão a da lista de cores. */
export const spoolSwatch = (s: Pick<Spool, 'color' | 'color_hex'>, colors: ColorDef[]) =>
  colorBg(s.color_hex ?? colors.find(c => c.name === s.color)?.hex ?? '#cccccc')

// Gramas em texto, igual na app e no admin: 750 g, 1 kg, 1,75 kg, 1,234 kg (sem arredondar).
export const kg = (g: number) => (g >= 1000 ? `${String(Math.round(g) / 1000).replace('.', ',')} kg` : `${Math.round(g)} g`)
