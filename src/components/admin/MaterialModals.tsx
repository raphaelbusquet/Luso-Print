import { useState } from 'react'
import { Modal, Field, inputStyle, selectStyle, primaryButton, ghostButton } from './ui'
import { ColorPicker, type ColorChoice } from '../filaments/ColorPicker'

export function AddMaterialModal({ onClose, onAdd }: { onClose: () => void; onAdd: (name: string) => Promise<string | null> }) {
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const save = async () => {
    setSaving(true)
    const err = await onAdd(name)
    setSaving(false)
    if (err) setError(err)
    else onClose()
  }

  return (
    <Modal title="Novo material" onClose={onClose} width={440}>
      <Field label="Nome" error={error}>
        <input
          style={inputStyle} value={name} autoFocus maxLength={40} placeholder="Ex.: PLA Wood"
          onChange={e => { setName(e.target.value); setError('') }}
          onKeyDown={e => { if (e.key === 'Enter') save() }}
        />
      </Field>
      <p style={{ fontSize: 11, color: 'var(--ink-mute)', lineHeight: 1.6, margin: '12px 0 0' }}>
        Entra como nova linha, ainda sem cores: as cores aparecem quando registar as bobinas na app Filamentos (ou em + Nova cor).
      </p>
      <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end', marginTop: 22 }}>
        <button onClick={onClose} style={ghostButton}>Cancelar</button>
        <button onClick={save} disabled={saving || !name.trim()} style={primaryButton(!saving && !!name.trim())}>
          {saving ? 'A guardar…' : 'Adicionar'}
        </button>
      </div>
    </Modal>
  )
}

// Cor de um material sem passar pela app Filamentos (as bobinas registadas na app criam a cor sozinhas).
export function AddColorModal({ materials, onClose, onAdd }: {
  materials: string[]; onClose: () => void
  onAdd: (name: string, hex: string, material: string) => Promise<string | null>
}) {
  const [material, setMaterial] = useState(materials[0] ?? '')
  const [color, setColor] = useState<ColorChoice>({ hex: null, label: '' })
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const ready = !!material && !!color.hex && !!color.label.trim()

  const save = async () => {
    if (!ready) return
    setSaving(true)
    const err = await onAdd(color.label, color.hex!.join(','), material)
    setSaving(false)
    if (err) setError(err)
    else onClose()
  }

  return (
    <Modal title="Nova cor" onClose={onClose} width={520}>
      <Field label="Material">
        <select style={selectStyle} value={material} onChange={e => { setMaterial(e.target.value); setColor({ hex: null, label: '' }) }}>
          {materials.map(m => <option key={m} value={m}>{m}</option>)}
        </select>
      </Field>
      <div style={{ marginTop: 14 }}>
        <ColorPicker key={material} material={material} value={color} onChange={c => { setColor(c); setError('') }} />
      </div>
      {error && <div role="alert" style={{ fontSize: 12, color: 'var(--terracotta)', marginTop: 12 }}>{error}</div>}
      <p style={{ fontSize: 11, color: 'var(--ink-mute)', lineHeight: 1.6, margin: '12px 0 0' }}>
        Entra em stock neste material. As bobinas registadas na app Filamentos já criam a cor sozinhas; use isto só para
        uma cor que não vai seguir em gramas.
      </p>
      <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end', marginTop: 22 }}>
        <button onClick={onClose} style={ghostButton}>Cancelar</button>
        <button onClick={save} disabled={saving || !ready} style={primaryButton(!saving && ready)}>
          {saving ? 'A guardar…' : 'Adicionar'}
        </button>
      </div>
    </Modal>
  )
}
