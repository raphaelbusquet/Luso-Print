import { useRef, useState } from 'react'
import { receive, uploadPhoto, type Spool, type ColorDef } from './api'
import { ColorPicker, type ColorChoice } from './ColorPicker'
import { Sheet, bigButton, chip, fieldLabel, textInput } from './ui'

// "Chegou filamento": foto, material, cor, peso e quantas bobinas iguais. Cria uma etiqueta por bobina.
export function ReceiveForm({ materials, colors, last, onDone, onClose }: {
  materials: string[]; colors: ColorDef[]
  last: { material?: string; brand?: string }
  onDone: (spools: Spool[]) => void; onClose: () => void
}) {
  const [photo, setPhoto] = useState<{ file: File; preview: string } | null>(null)
  const [material, setMaterial] = useState(last.material ?? '')
  const [color, setColor] = useState<ColorChoice>({ hex: null, label: '', family: '' })
  const [brand, setBrand] = useState(last.brand ?? 'Bambu Lab')
  const [grams, setGrams] = useState(1000)
  const [customGrams, setCustomGrams] = useState('')
  const [count, setCount] = useState(1)
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const fileInput = useRef<HTMLInputElement>(null)

  const weight = customGrams ? Number(customGrams) : grams
  const ready = material && color.family && weight > 0 && weight <= 20000 && count >= 1

  const save = async () => {
    if (!ready || saving) return
    setSaving(true); setError('')
    try {
      const photoUrl = photo ? await uploadPhoto(photo.file) : null
      const spools = await receive({ material, color: color.family, colorHex: color.hex?.join(',') ?? null, grams: weight, count, brand, colorLabel: color.label, photoUrl, notes })
      onDone(spools)
    } catch (e) {
      setError(`Não foi possível guardar: ${e instanceof Error ? e.message : String(e)}`)
      setSaving(false)
    }
  }

  return (
    <Sheet title="Chegou filamento" onClose={onClose}>
      <button onClick={() => fileInput.current?.click()} style={{ width: '100%', aspectRatio: photo ? '4/3' : '16/7', borderRadius: 14, border: photo ? 'none' : '1.5px dashed var(--rule)', background: photo ? `center/cover no-repeat url(${photo.preview})` : 'var(--paper)', color: 'var(--ink-soft)', fontSize: 16, fontFamily: 'inherit', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
        {!photo && <><span style={{ fontSize: 22 }}>📷</span> Tirar foto da bobina</>}
      </button>
      {photo && <button onClick={() => fileInput.current?.click()} style={{ ...chip(false), marginTop: 8 }}>Trocar foto</button>}
      <input ref={fileInput} type="file" accept="image/*" capture="environment" hidden onChange={e => {
        const f = e.target.files?.[0]
        if (f) setPhoto({ file: f, preview: URL.createObjectURL(f) })
      }} />

      <div style={fieldLabel}>Material</div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {materials.map(m => <button key={m} onClick={() => setMaterial(m)} style={chip(material === m)}>{m}</button>)}
      </div>

      <div style={fieldLabel}>Cor</div>
      {material
        ? <ColorPicker key={material} material={material} families={colors} photo={photo?.preview ?? null} value={color} onChange={setColor} />
        : <p style={{ fontSize: 14, color: 'var(--ink-mute)', margin: 0 }}>Escolha primeiro o material.</p>}

      <div style={fieldLabel}>Peso de filamento em cada bobina</div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
        {[1000, 500, 250].map(g => <button key={g} onClick={() => { setGrams(g); setCustomGrams('') }} style={chip(!customGrams && grams === g)}>{g === 1000 ? '1 kg' : `${g} g`}</button>)}
        <input style={{ ...textInput, width: 110 }} value={customGrams} inputMode="numeric" placeholder="outro (g)" onChange={e => setCustomGrams(e.target.value.replace(/\D/g, '').slice(0, 5))} />
      </div>

      <div style={fieldLabel}>Quantas bobinas iguais chegaram</div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        <button onClick={() => setCount(c => Math.max(1, c - 1))} style={{ ...chip(false), width: 48, height: 48, fontSize: 22, padding: 0 }} aria-label="Menos uma">−</button>
        <span className="serif" style={{ fontSize: 30, minWidth: 28, textAlign: 'center' }}>{count}</span>
        <button onClick={() => setCount(c => Math.min(20, c + 1))} style={{ ...chip(false), width: 48, height: 48, fontSize: 22, padding: 0 }} aria-label="Mais uma">+</button>
        <span style={{ fontSize: 13, color: 'var(--ink-mute)' }}>{count === 1 ? '1 etiqueta' : `${count} etiquetas`}</span>
      </div>

      <div style={fieldLabel}>Marca</div>
      <input style={textInput} value={brand} onChange={e => setBrand(e.target.value)} maxLength={40} />
      <div style={fieldLabel}>Notas (opcional)</div>
      <input style={textInput} value={notes} onChange={e => setNotes(e.target.value)} maxLength={300} placeholder="Ex.: fornecedor, lote, preço" />

      {error && <p role="alert" style={{ color: 'var(--terracotta)', fontSize: 14 }}>{error}</p>}
      <button onClick={save} disabled={!ready || saving} style={{ ...bigButton(true), marginTop: 22, opacity: ready && !saving ? 1 : 0.45 }}>
        {saving ? 'A guardar…' : !material ? 'Escolha o material' : !color.family ? 'Escolha a cor' : `Registar ${count === 1 ? 'bobina' : `${count} bobinas`}`}
      </button>
    </Sheet>
  )
}
