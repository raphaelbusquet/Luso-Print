import { useEffect, useMemo, useRef, useState } from 'react'
import { bambuFor, nearestBambu, familyOf, swatch } from './colorMatch'
import { isLight, type ColorDef } from './api'
import { chip, fieldLabel, textInput } from './ui'

export type ColorChoice = { hex: string[] | null; label: string; family: string }

// Escolher a cor exata da bobina: paleta oficial Bambu do material, tirar a cor da foto (com as Bambu
// mais parecidas) ou seletor livre. A família do site (branco, verde…) é escolhida sozinha e pode mudar-se.
export function ColorPicker({ material, families, photo, value, onChange }: {
  material: string; families: ColorDef[]; photo: string | null
  value: ColorChoice; onChange: (v: ColorChoice) => void
}) {
  const palette = useMemo(() => bambuFor(material), [material])
  const [mode, setMode] = useState<'bambu' | 'foto' | 'outra'>(() => (palette.length ? 'bambu' : photo ? 'foto' : 'outra'))
  const [familyTouched, setFamilyTouched] = useState(false)
  const [sample, setSample] = useState<{ hex: string; x: number; y: number } | null>(null)
  const img = useRef<HTMLImageElement>(null)

  useEffect(() => { if (mode === 'bambu' && !palette.length) setMode(photo ? 'foto' : 'outra') }, [palette.length, mode, photo])

  const pick = (hex: string[], label: string) => {
    onChange({ hex, label, family: familyTouched && value.family ? value.family : familyOf(hex[0], families) })
  }

  // Média de um quadrado de 9×9 px à volta do toque (a foto tem ruído e reflexos).
  const sampleAt = (e: React.MouseEvent<HTMLImageElement>) => {
    const el = img.current
    if (!el || !el.naturalWidth) return
    const r = el.getBoundingClientRect()
    const fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height
    const canvas = document.createElement('canvas')
    const scale = Math.min(1, 600 / Math.max(el.naturalWidth, el.naturalHeight))
    canvas.width = Math.round(el.naturalWidth * scale); canvas.height = Math.round(el.naturalHeight * scale)
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!
    ctx.drawImage(el, 0, 0, canvas.width, canvas.height)
    const cx = Math.round(fx * canvas.width), cy = Math.round(fy * canvas.height)
    const d = ctx.getImageData(Math.max(0, cx - 4), Math.max(0, cy - 4), 9, 9).data
    let rr = 0, gg = 0, bb = 0, n = 0
    for (let i = 0; i < d.length; i += 4) { rr += d[i]; gg += d[i + 1]; bb += d[i + 2]; n++ }
    const hex = '#' + [rr, gg, bb].map(v => Math.round(v / n).toString(16).padStart(2, '0')).join('').toUpperCase()
    setSample({ hex, x: fx * 100, y: fy * 100 })
  }

  const suggestions = sample ? nearestBambu(sample.hex, material, 4) : []
  const selectedKey = value.hex?.join(',') ?? ''

  return (
    <div>
      <div style={{ display: 'flex', gap: 6, background: 'rgba(43,39,34,0.06)', padding: 4, borderRadius: 12 }}>
        {([['bambu', 'Bambu Lab'], ['foto', 'Da foto'], ['outra', 'Outra']] as const).map(([id, label]) => (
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
              <button key={c.en} onClick={() => pick(c.hex, c.en)} aria-pressed={on}
                style={{ border: 'none', background: 'transparent', padding: 0, fontFamily: 'inherit', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5 }}>
                <span style={{ width: '100%', aspectRatio: '1', borderRadius: 12, background: swatch(c.hex), border: isLight(c.hex[0]) ? '1px solid rgba(43,39,34,0.18)' : 'none', outline: on ? '3px solid var(--ink)' : 'none', outlineOffset: 2 }} />
                <span style={{ fontSize: 11, lineHeight: 1.2, color: 'var(--ink)', textAlign: 'center' }}>{c.pt}</span>
                {c.pt !== c.en && <span style={{ fontSize: 10, lineHeight: 1.1, color: 'var(--ink-mute)', textAlign: 'center', marginTop: -3 }}>{c.en}</span>}
              </button>
            )
          })}
        </div>
      )}

      {mode === 'foto' && (
        photo ? (
          <div style={{ marginTop: 14 }}>
            <div style={{ position: 'relative', borderRadius: 14, overflow: 'hidden' }}>
              <img ref={img} src={photo} alt="Foto da bobina" crossOrigin="anonymous" onClick={sampleAt} style={{ width: '100%', display: 'block', cursor: 'crosshair' }} />
              {sample && <span aria-hidden style={{ position: 'absolute', left: `${sample.x}%`, top: `${sample.y}%`, width: 30, height: 30, marginLeft: -15, marginTop: -15, borderRadius: '50%', border: '3px solid #fff', boxShadow: '0 0 0 1px rgba(0,0,0,0.4)', background: sample.hex }} />}
            </div>
            <p style={{ fontSize: 13, color: 'var(--ink-mute)', margin: '8px 2px 0', lineHeight: 1.5 }}>
              Toque no filamento, numa parte sem reflexo. A luz muda a cor: escolha a sugestão mais parecida.
            </p>
            {sample && (
              <div style={{ marginTop: 12 }}>
                <button onClick={() => pick([sample.hex], value.label || '')} style={{ ...chip(selectedKey === sample.hex), display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ width: 20, height: 20, borderRadius: '50%', background: sample.hex, border: '1px solid rgba(43,39,34,0.2)' }} /> Usar a cor da foto
                </button>
                <div style={{ fontSize: 12, color: 'var(--ink-mute)', margin: '12px 2px 8px' }}>Bambu mais parecidas</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {suggestions.map(c => (
                    <button key={c.type + c.en} onClick={() => pick(c.hex, c.en)} style={{ ...chip(selectedKey === c.hex.join(',') && value.label === c.en), display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ width: 20, height: 20, borderRadius: '50%', background: swatch(c.hex), border: '1px solid rgba(43,39,34,0.2)' }} /> {c.en}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : <p style={{ fontSize: 14, color: 'var(--ink-mute)', marginTop: 14 }}>Tire primeiro a foto da bobina (lá em cima).</p>
      )}

      {mode === 'outra' && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 14 }}>
          <label style={{ position: 'relative', width: 64, height: 64, borderRadius: 14, overflow: 'hidden', background: value.hex ? swatch(value.hex) : 'conic-gradient(red, yellow, lime, cyan, blue, magenta, red)', border: '1px solid var(--rule)', flexShrink: 0 }}>
            <input type="color" value={value.hex?.[0]?.toLowerCase() ?? '#cccccc'} onChange={e => pick([e.target.value.toUpperCase()], value.label)}
              style={{ position: 'absolute', inset: 0, opacity: 0, width: '100%', height: '100%', cursor: 'pointer' }} aria-label="Escolher cor" />
          </label>
          <span style={{ fontSize: 14, color: 'var(--ink-soft)', lineHeight: 1.5 }}>Toque no quadrado para abrir o seletor de cores do iPhone.</span>
        </div>
      )}

      <input style={{ ...textInput, marginTop: 14 }} value={value.label} maxLength={60} placeholder="Nome da cor no rótulo (ex.: Jade White)"
        onChange={e => onChange({ ...value, label: e.target.value })} />

      <div style={fieldLabel}>Cor no site {value.family && <span style={{ textTransform: 'none', letterSpacing: 0, color: 'var(--ink)' }}>— {value.family}</span>}</div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 10 }}>
        {families.map(c => (
          <button key={c.name} onClick={() => { setFamilyTouched(true); onChange({ ...value, family: c.name }) }} aria-label={c.name} aria-pressed={value.family === c.name}
            style={{ aspectRatio: '1', borderRadius: '50%', background: c.hex, border: isLight(c.hex) ? '1px solid rgba(43,39,34,0.2)' : 'none', outline: value.family === c.name ? '3px solid var(--ink)' : 'none', outlineOffset: 2, padding: 0 }} />
        ))}
      </div>
      <p style={{ fontSize: 12, color: 'var(--ink-mute)', margin: '8px 2px 0', lineHeight: 1.5 }}>É esta que conta para o "em stock" das cores na loja. Escolhida sozinha pela cor; toque noutra para mudar.</p>
    </div>
  )
}
