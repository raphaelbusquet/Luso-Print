import { useState } from 'react'
import { Modal, Field, inputStyle, primaryButton, ghostButton } from './ui'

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
        Entra como nova linha da tabela, com todas as cores em stock. Ajuste depois o que não tiver.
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

export function AddColorModal({ onClose, onAdd }: { onClose: () => void; onAdd: (name: string, hex: string) => Promise<string | null> }) {
  const [name, setName] = useState('')
  const [hex, setHex] = useState('#C9826E')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const validHex = /^#[0-9a-f]{6}$/i.test(hex)

  const save = async () => {
    setSaving(true)
    const err = await onAdd(name, hex)
    setSaving(false)
    if (err) setError(err)
    else onClose()
  }

  return (
    <Modal title="Nova cor" onClose={onClose} width={440}>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 12, alignItems: 'end' }}>
        <Field label="Nome" error={error}>
          <input
            style={inputStyle} value={name} autoFocus maxLength={30} placeholder="Ex.: dourado"
            onChange={e => { setName(e.target.value); setError('') }}
            onKeyDown={e => { if (e.key === 'Enter') save() }}
          />
        </Field>
        <Field label="Cor">
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <input
              type="color" value={validHex ? hex : '#000000'} onChange={e => setHex(e.target.value.toUpperCase())}
              aria-label="Escolher cor"
              style={{ width: 44, height: 40, padding: 2, border: '1px solid var(--rule)', borderRadius: 4, background: 'var(--paper)', cursor: 'pointer' }}
            />
            <input
              style={{ ...inputStyle, width: 96, fontFamily: 'monospace' }} value={hex} maxLength={7}
              onChange={e => setHex(e.target.value.startsWith('#') ? e.target.value : `#${e.target.value}`)}
              aria-label="Código da cor"
            />
          </div>
        </Field>
      </div>
      <p style={{ fontSize: 11, color: 'var(--ink-mute)', lineHeight: 1.6, margin: '12px 0 0' }}>
        Entra como nova coluna da tabela, em stock em todos os materiais. Ajuste depois o que não tiver.
      </p>
      <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end', marginTop: 22 }}>
        <button onClick={onClose} style={ghostButton}>Cancelar</button>
        <button onClick={save} disabled={saving || !name.trim() || !validHex} style={primaryButton(!saving && !!name.trim() && validHex)}>
          {saving ? 'A guardar…' : 'Adicionar'}
        </button>
      </div>
    </Modal>
  )
}
