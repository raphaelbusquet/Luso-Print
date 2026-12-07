import { useEffect, useMemo, useState } from 'react'
import { bambuFor, swatch } from './colorMatch'
import { isLight } from './api'
import { textInput } from './ui'

/** Cor exata da bobina: o nome é o do rótulo e é ele que aparece no site (lista de cores e produtos). */
export type ColorChoice = { hex: string[] | null; label: string }

// Paleta oficial Bambu do material ou uma cor livre ("Outra", com o seletor do iPhone).
export function ColorPicker({ material, value, onChange }: {
  material: string
  value: ColorChoice; onChange: (v: ColorChoice) => void
}) {
  const palette = useMemo(() => bambuFor(material), [material])
  const [mode, setMode] = useState<'bambu' | 'outra'>(() => (palette.length ? 'bambu' : 'outra'))
  useEffect(() => { if (mode === 'bambu' && !palette.length) setMode('outra') }, [palette.length, mode])

  const selectedKey = value.hex?.join(',') ?? ''

  return (
    <div>
      <div style={{ display: 'flex', gap: 6, background: 'rgba(43,39,34,0.06)', padding: 4, borderRadius: 12 }}>
        {([['bambu', 'Bambu Lab'], ['outra', 'Outra']] as const).map(([id, label]) => (
          <button key={id} onClick={() => setMode(id)} disabled={id === 'bambu' && !palette.length}
            style={{ flex: 1, padding: '10px 6px', borderRadius: 9, border: 'none', fontFamily: 'inherit', fontSize: 14,
              background: mode === id ? 'var(--paper)' : 'transparent', color: id === 'bambu' && !palette.length ? 'var(--ink-mute)' : 'var(--ink)',
              boxShadow: mode === id ? '0 1px 3px rgba(43,39,34,0.12)' : 'none' }}>{label}</button>
        ))}
      </div>

      {mode === 'bambu' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10, marginTop: 14 }}>
          {palette.map(c => {
            const on = selectedKey === c.hex.join(',') && value.label === c.en
            return (
              <button key={c.en} onClick={() => onChange({ hex: c.hex, label: c.en })} aria-pressed={on}
                style={{ border: 'none', background: 'transparent', padding: 0, fontFamily: 'inherit', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5 }}>
                <span style={{ width: '100%', aspectRatio: '1', borderRadius: 12, background: swatch(c.hex), border: isLight(c.hex[0]) ? '1px solid rgba(43,39,34,0.18)' : 'none', outline: on ? '3px solid var(--ink)' : 'none', outlineOffset: 2 }} />
                <span style={{ fontSize: 11, lineHeight: 1.2, color: 'var(--ink)', textAlign: 'center' }}>{c.pt}</span>
                {c.pt !== c.en && <span style={{ fontSize: 10, lineHeight: 1.1, color: 'var(--ink-mute)', textAlign: 'center', marginTop: -3 }}>{c.en}</span>}
              </button>
            )
          })}
        </div>
      )}

      {mode === 'outra' && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 14 }}>
          <label style={{ position: 'relative', width: 64, height: 64, borderRadius: 14, overflow: 'hidden', background: value.hex ? swatch(value.hex) : 'conic-gradient(red, yellow, lime, cyan, blue, magenta, red)', border: '1px solid var(--rule)', flexShrink: 0 }}>
            <input type="color" value={value.hex?.[0]?.toLowerCase() ?? '#cccccc'} onChange={e => onChange({ ...value, hex: [e.target.value.toUpperCase()] })}
              style={{ position: 'absolute', inset: 0, opacity: 0, width: '100%', height: '100%', cursor: 'pointer' }} aria-label="Escolher cor" />
          </label>
          <span style={{ fontSize: 14, color: 'var(--ink-soft)', lineHeight: 1.5 }}>Toque no quadrado para abrir o seletor de cores do iPhone e escreva o nome em baixo.</span>
        </div>
      )}

      <input style={{ ...textInput, marginTop: 14 }} value={value.label} maxLength={60} placeholder="Nome da cor (ex.: Jade White)"
        onChange={e => onChange({ ...value, label: e.target.value })} />
      <p style={{ fontSize: 12, color: 'var(--ink-mute)', margin: '8px 2px 0', lineHeight: 1.5 }}>
        É este nome e esta cor que aparecem no site, nos Materiais e para escolher nos produtos.
      </p>
    </div>
  )
}
