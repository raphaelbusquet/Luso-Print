import { useRef, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { UNIVERSOS } from '../../data'
import { WEIGHT_BY_UNIVERSO_G, DEFAULT_WEIGHT_G } from '../../data/weights'
import { Modal, Field, inputStyle, selectStyle, labelStyle, primaryButton, ghostButton } from './ui'
import { money } from './types'
import { prepareImage } from '../../lib/prepareImage'
import { useMaterials } from '../../context/MaterialsContext'
import { ALL_SHOP_PRODUCTS, type ColorOption } from '../../data/shop'
import { colorBg, isLight } from '../../lib/colorSwatch'

// Editar um produto (preço, descrição, fotos) ou criar um produto novo numa secção da loja.
// Produto do site: as alterações ficam por cima do código (price_override, description_override,
// images_override) e o ↺ volta ao que está no site. Produto novo: vive só no banco (source = 'admin').

export type ProductRow = {
  id: string; name: string; price: number; img: string | null; category: string
  weight_g: number; weight_override_g: number | null; active: boolean; synced_at: string
  source: 'site' | 'admin'; universo_id: string | null; description: string | null; images: string[] | null
  tag: string | null; edit_price: boolean; price_override: number | null
  description_override: string | null; images_override: string[] | null
  color_options: ColorOption[] | null
}

type Pair = { material: string; color: string }
const toPairs = (opts: ColorOption[] | null | undefined): Pair[] => (opts ?? []).flatMap(o => o.materials.map(material => ({ material, color: o.color })))
// Junta por cor, pela ordem escolhida (a primeira é a que vem selecionada na loja).
const toOptions = (pairs: Pair[]): ColorOption[] => {
  const out: ColorOption[] = []
  for (const p of pairs) {
    const o = out.find(x => x.color === p.color)
    if (o) { if (!o.materials.includes(p.material)) o.materials.push(p.material) } else out.push({ color: p.color, materials: [p.material] })
  }
  return out
}
const pairKey = (p: Pair) => `${p.material}:${p.color}`

const TAGS = ['', 'NOVO', 'PERSONALIZÁVEL', 'EDIÇÃO LIMITADA']
const BUCKET = 'product-images'
const MAX_BYTES = 5 * 1024 * 1024

const parsePrice = (v: string) => {
  const n = Number(v.replace(/\s|€/g, '').replace(',', '.'))
  return Number.isFinite(n) && n > 0 && n < 100000 ? Math.round(n * 100) / 100 : null
}
const priceText = (n: number) => String(n).replace('.', ',')
const slug = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'produto'
const sameList = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x === b[i])

export function ProductEditor({ product, onClose, onSaved }: {
  product: ProductRow | null // null = produto novo
  onClose: () => void
  onSaved: () => void
}) {
  const isNew = product == null
  const isSite = product?.source === 'site'
  const [id] = useState(() => product?.id ?? '')
  const siteImages = isSite ? (product.images?.length ? product.images : product.img ? [product.img] : []) : []

  const [name, setName] = useState(product?.name ?? '')
  const [universo, setUniverso] = useState(product?.universo_id ?? '')
  const [price, setPrice] = useState(() => {
    if (!product) return ''
    return priceText(isSite && product.price_override != null ? product.price_override : product.price)
  })
  const [description, setDescription] = useState(() => (isSite ? product.description_override ?? product.description : product?.description) ?? '')
  const [images, setImages] = useState<string[]>(() => (isSite ? product.images_override ?? siteImages : product?.images ?? []))
  const [tag, setTag] = useState(product?.tag ?? '')
  const [weight, setWeight] = useState(() => String(product?.weight_override_g ?? product?.weight_g ?? ''))
  const [active, setActive] = useState(product?.active ?? true)
  const [pairs, setPairs] = useState<Pair[]>(() => toPairs(product?.color_options))
  const [pickingColors, setPickingColors] = useState(false)
  const { rows: materialColors, colors, materials } = useMaterials()
  const codeColors = isSite ? ALL_SHOP_PRODUCTS.find(x => x.id === product.id)?.colorOptions ?? [] : []
  const colorHex = (name: string) => colors.find(c => c.name === name)?.hex ?? '#CCCCCC'
  const togglePair = (p: Pair) => setPairs(list => list.some(x => pairKey(x) === pairKey(p)) ? list.filter(x => pairKey(x) !== pairKey(p)) : [...list, p])
  const [uploading, setUploading] = useState(0)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)

  const canEditPrice = !isSite || product.edit_price
  // Variantes (Kit Nail por tamanho, brocas extra…) não têm página própria: só o preço.
  const contentEditable = !isSite || !!product.universo_id
  const parsedPrice = parsePrice(price)
  const weightNum = Math.round(Number(weight.replace(/\D/g, '')))
  const problems = [
    !isSite && !name.trim() && 'Falta o nome.',
    !isSite && !universo && 'Escolha a secção da loja.',
    canEditPrice && parsedPrice == null && 'Preço inválido.',
    contentEditable && images.length === 0 && 'Ponha pelo menos uma foto.',
    !(weightNum > 0 && weightNum <= 50000) && 'Peso inválido.',
  ].filter(Boolean) as string[]

  const upload = async (files: FileList | null) => {
    if (!files?.length) return
    setError('')
    const folder = id || 'novos'
    for (const file of Array.from(files)) {
      setUploading(n => n + 1)
      try {
        const blob = await prepareImage(file)
        if (blob.size > MAX_BYTES) throw new Error('a foto tem mais de 5 MB')
        const ext = blob.type === 'image/png' ? 'png' : blob.type === 'image/webp' ? 'webp' : 'jpg'
        const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`
        const { error: err } = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: blob.type, cacheControl: '31536000' })
        if (err) throw err
        const url = supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl
        setImages(list => [...list, url])
      } catch (e) {
        setError(`Não foi possível enviar ${file.name}: ${e instanceof Error ? e.message : String(e)}`)
      } finally {
        setUploading(n => n - 1)
      }
    }
    if (fileInput.current) fileInput.current.value = ''
  }

  const move = (i: number, d: -1 | 1) => setImages(list => {
    const j = i + d
    if (j < 0 || j >= list.length) return list
    const next = [...list]; [next[i], next[j]] = [next[j], next[i]]; return next
  })

  const save = async () => {
    if (problems.length || uploading) return
    setSaving(true); setError('')
    const now = new Date().toISOString()
    let err: { message: string } | null = null
    if (isSite) {
      const siteDesc = (product.description ?? '').trim()
      const desc = description.trim()
      const res = await supabase.from('products').update({
        price_override: canEditPrice && parsedPrice !== product.price ? parsedPrice : null,
        description_override: desc && desc !== siteDesc ? desc : null,
        images_override: sameList(images, siteImages) ? null : images,
        weight_override_g: weightNum === product.weight_g ? null : weightNum,
        color_options: pairs.length ? toOptions(pairs) : null,
        updated_at: now,
      }).eq('id', product.id)
      err = res.error
    } else {
      const u = UNIVERSOS.find(x => x.id === universo)
      const row = {
        name: name.trim(), price: parsedPrice!, universo_id: universo, category: u?.nome ?? universo,
        description: description.trim() || null, images, img: images[0], tag: tag || null, weight_g: weightNum, active,
        color_options: pairs.length ? toOptions(pairs) : null,
      }
      if (isNew) {
        const newId = `${slug(name)}-${Math.random().toString(36).slice(2, 6)}`
        err = (await supabase.from('products').insert({ id: newId, source: 'admin', ...row })).error
      } else {
        err = (await supabase.from('products').update({ ...row, weight_override_g: null, updated_at: now }).eq('id', product.id)).error
      }
    }
    setSaving(false)
    if (err) { setError(`Não foi possível guardar: ${err.message}`); return }
    onSaved()
  }

  const remove = async () => {
    if (!product || isSite) return
    if (!confirmDelete) { setConfirmDelete(true); return }
    setSaving(true)
    const { error: err } = await supabase.from('products').delete().eq('id', product.id)
    setSaving(false)
    if (err) { setError(`Não foi possível apagar: ${err.message}`); return }
    onSaved()
  }

  const resetLink = (show: boolean, onClick: () => void, title: string, inline = false) => show && (
    <button type="button" onClick={onClick} title={title} style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: 'var(--ink-mute)', fontSize: 11, padding: 0, marginLeft: inline ? 8 : 0, marginTop: inline ? 0 : 8, textDecoration: 'underline' }}>
      ↺ {title}
    </button>
  )

  return (
    <Modal title={isNew ? 'Novo produto' : isSite ? product.name : 'Editar produto'} onClose={onClose} width={640}>
      {isSite && (
        <p style={{ fontSize: 11, color: 'var(--ink-mute)', lineHeight: 1.6, margin: '0 0 18px' }}>
          {product.category} · {product.id}. O que mudar aqui aparece logo na loja, por cima do que está no código.
        </p>
      )}

      {!isSite && (
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', gap: 14 }}>
          <div style={{ gridColumn: '1 / -1' }}>
            <Field label="Nome"><input style={inputStyle} value={name} maxLength={80} autoFocus={isNew} onChange={e => setName(e.target.value)} placeholder="Ex.: Vaso Lua" /></Field>
          </div>
          <Field label="Secção da loja">
            <select style={selectStyle} value={universo} onChange={e => {
              setUniverso(e.target.value)
              if (isNew) setWeight(String(WEIGHT_BY_UNIVERSO_G[e.target.value] ?? DEFAULT_WEIGHT_G))
            }}>
              <option value="">Escolher…</option>
              {UNIVERSOS.map(u => <option key={u.id} value={u.id}>{u.nome}</option>)}
            </select>
          </Field>
          <Field label="Etiqueta">
            <select style={selectStyle} value={tag} onChange={e => setTag(e.target.value)}>
              {TAGS.map(x => <option key={x} value={x}>{x || 'Nenhuma'}</option>)}
            </select>
          </Field>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', gap: 14, marginTop: isSite ? 0 : 14 }}>
        <Field label="Preço (€)">
          {canEditPrice
            ? <input style={inputStyle} value={price} inputMode="decimal" onChange={e => setPrice(e.target.value.replace(/[^\d.,]/g, '').slice(0, 9))} placeholder="Ex.: 24,90" />
            : <div style={{ fontSize: 13, color: 'var(--ink-soft)', padding: '10px 0' }}>{money(product!.price)} — tem opções/tamanhos com preço próprio; muda-se no código.</div>}
          {isSite && canEditPrice && (
            <div style={{ fontSize: 11, color: 'var(--ink-mute)', marginTop: 6 }}>
              No site: {money(product.price)}
              {resetLink(parsedPrice != null && parsedPrice !== product.price, () => setPrice(priceText(product.price)), 'voltar', true)}
            </div>
          )}
        </Field>
        <Field label="Peso com caixa (g)">
          <input style={inputStyle} value={weight} inputMode="numeric" onChange={e => setWeight(e.target.value.replace(/\D/g, '').slice(0, 5))} />
          {isSite && (
            <div style={{ fontSize: 11, color: 'var(--ink-mute)', marginTop: 6 }}>
              No site: {product.weight_g} g · usado nos portes CTT
              {resetLink(weightNum !== product.weight_g, () => setWeight(String(product.weight_g)), 'voltar', true)}
            </div>
          )}
        </Field>
      </div>

      {contentEditable && <>
      <div style={{ marginTop: 14 }}>
        <Field label="Descrição">
          <textarea style={{ ...inputStyle, minHeight: 110, resize: 'vertical', lineHeight: 1.6 }} value={description} maxLength={2000} onChange={e => setDescription(e.target.value)} placeholder="Texto que aparece ao abrir o produto na loja." />
        </Field>
        {isSite && resetLink(description.trim() !== (product.description ?? '').trim(), () => setDescription(product.description ?? ''), 'voltar ao texto do site')}
      </div>

      <div style={{ marginTop: 18 }}>
        <span style={labelStyle}>Fotos <span style={{ textTransform: 'none', letterSpacing: 0 }}>— a primeira é a capa</span></span>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(104px, 1fr))', gap: 10 }}>
          {images.map((src, i) => (
            <div key={src + i} style={{ position: 'relative', borderRadius: 6, overflow: 'hidden', background: 'var(--linen)', aspectRatio: '1' }}>
              <img src={src} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
              {i === 0 && <span style={{ position: 'absolute', top: 6, left: 6, fontSize: 9, letterSpacing: '0.12em', background: 'var(--ink)', color: '#fff', padding: '2px 6px', borderRadius: 3 }}>CAPA</span>}
              <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, display: 'flex', justifyContent: 'space-between', background: 'rgba(43,39,34,0.55)' }}>
                {[
                  ['←', () => move(i, -1), 'Mover para a esquerda', i === 0],
                  ['✕', () => setImages(list => list.filter((_, k) => k !== i)), 'Tirar esta foto', false],
                  ['→', () => move(i, 1), 'Mover para a direita', i === images.length - 1],
                ].map(([label, fn, title, disabled]) => (
                  <button key={title as string} type="button" onClick={fn as () => void} disabled={disabled as boolean} aria-label={title as string} title={title as string}
                    style={{ flex: 1, border: 'none', background: 'transparent', color: '#fff', cursor: disabled ? 'default' : 'pointer', opacity: disabled ? 0.3 : 1, padding: '5px 0', fontSize: 13 }}>
                    {label as string}
                  </button>
                ))}
              </div>
            </div>
          ))}
          <button type="button" onClick={() => fileInput.current?.click()} disabled={uploading > 0}
            style={{ aspectRatio: '1', border: '1px dashed var(--rule)', borderRadius: 6, background: 'transparent', cursor: 'pointer', color: 'var(--ink-soft)', fontSize: 11, fontFamily: 'inherit', letterSpacing: '0.06em' }}>
            {uploading > 0 ? `A enviar… (${uploading})` : '+ Adicionar fotos'}
          </button>
        </div>
        <input ref={fileInput} type="file" accept="image/*" multiple hidden onChange={e => upload(e.target.files)} />
        {isSite && resetLink(!sameList(images, siteImages), () => setImages(siteImages), 'voltar às fotos do site')}
      </div>
      </>}

      {contentEditable && (
        <div style={{ marginTop: 18 }}>
          <span style={labelStyle}>Cores <span style={{ textTransform: 'none', letterSpacing: 0 }}>— as que o cliente pode escolher; a primeira vem selecionada</span></span>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
            {pairs.map(p => (
              <span key={pairKey(p)} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '5px 6px 5px 6px', border: '1px solid var(--rule)', borderRadius: 999, fontSize: 12, background: 'var(--paper)' }}>
                <span style={{ width: 18, height: 18, borderRadius: '50%', background: colorBg(colorHex(p.color)), border: isLight(colorHex(p.color)) ? '1px solid rgba(43,39,34,0.2)' : 'none' }} />
                <span style={{ textTransform: 'capitalize' }}>{p.color}</span>
                <span style={{ color: 'var(--ink-mute)', fontSize: 10 }}>{p.material}</span>
                <button type="button" onClick={() => togglePair(p)} aria-label={`Tirar ${p.color} ${p.material}`} style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: 'var(--ink-mute)', fontSize: 13, padding: '0 4px' }}>✕</button>
              </span>
            ))}
            <button type="button" onClick={() => setPickingColors(v => !v)} style={{ ...ghostButton, padding: '7px 14px', fontSize: 10 }}>
              {pickingColors ? 'Fechar' : '+ Adicionar cor'}
            </button>
          </div>
          {pairs.length === 0 && codeColors.length > 0 && (
            <div style={{ fontSize: 11, color: 'var(--ink-mute)', marginTop: 8, lineHeight: 1.6 }}>
              Sem cores escolhidas: a loja mostra as do código ({codeColors.map(c => c.color).join(', ')} · {[...new Set(codeColors.flatMap(c => c.materials))].join(', ')}).
            </div>
          )}
          {pickingColors && (
            <div style={{ marginTop: 10, border: '1px solid var(--rule)', borderRadius: 8, padding: 12, maxHeight: 280, overflowY: 'auto' }}>
              {materials.map(mat => {
                const list = materialColors.filter(r => r.material === mat).map(r => r.color)
                if (!list.length) return null
                return (
                  <div key={mat} style={{ marginBottom: 10 }}>
                    <div style={{ fontSize: 10, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--ink-mute)', marginBottom: 6 }}>{mat}</div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {list.map(color => {
                        const p = { material: mat, color }
                        const on = pairs.some(x => pairKey(x) === pairKey(p))
                        const avail = materialColors.find(r => r.material === mat && r.color === color)?.available !== false
                        return (
                          <button key={color} type="button" onClick={() => togglePair(p)} aria-pressed={on}
                            title={avail ? 'Em stock' : 'Fora de stock'}
                            style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '5px 10px 5px 6px', borderRadius: 999, cursor: 'pointer', fontFamily: 'inherit', fontSize: 12,
                              border: on ? '1.5px solid var(--ink)' : '1px solid var(--rule)', background: on ? 'rgba(43,39,34,0.06)' : 'transparent', opacity: avail ? 1 : 0.55 }}>
                            <span style={{ width: 16, height: 16, borderRadius: '50%', background: colorBg(colorHex(color)), border: isLight(colorHex(color)) ? '1px solid rgba(43,39,34,0.2)' : 'none' }} />
                            <span style={{ textTransform: 'capitalize' }}>{color}</span>{on && ' ✓'}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                )
              })}
              {!materialColors.length && <div style={{ fontSize: 12, color: 'var(--ink-mute)' }}>Ainda não há cores. Registe as bobinas na app Filamentos (ou em Materiais → + Nova cor).</div>}
            </div>
          )}
        </div>
      )}

      {!isSite && !isNew && (
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 18, fontSize: 13, color: 'var(--ink-soft)', cursor: 'pointer' }}>
          <input type="checkbox" checked={active} onChange={e => setActive(e.target.checked)} />
          Visível na loja
        </label>
      )}

      {(error || (problems.length > 0 && !isNew)) && (
        <div role="alert" style={{ fontSize: 12, color: 'var(--terracotta)', marginTop: 14 }}>{error || problems[0]}</div>
      )}

      <div style={{ display: 'flex', gap: 12, justifyContent: 'space-between', alignItems: 'center', marginTop: 22, flexWrap: 'wrap' }}>
        <div>
          {!isSite && !isNew && (
            <button type="button" onClick={remove} disabled={saving} style={{ ...ghostButton, color: 'var(--terracotta)', borderColor: confirmDelete ? 'var(--terracotta)' : 'var(--rule)' }}>
              {confirmDelete ? 'Carregue de novo para apagar' : 'Apagar produto'}
            </button>
          )}
        </div>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          {isNew && problems.length > 0 && <span style={{ fontSize: 11, color: 'var(--ink-mute)' }}>{problems[0]}</span>}
          <button type="button" onClick={onClose} style={ghostButton}>Cancelar</button>
          <button type="button" onClick={save} disabled={saving || uploading > 0 || problems.length > 0} style={primaryButton(!saving && !uploading && problems.length === 0)}>
            {saving ? 'A guardar…' : isNew ? 'Criar produto' : 'Guardar'}
          </button>
        </div>
      </div>
    </Modal>
  )
}
