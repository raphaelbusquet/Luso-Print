import { useMemo, useState } from 'react'
import { spoolSwatch, isLight, kg, type Spool, type ColorDef } from './api'
import { Sheet, bigButton, chip } from './ui'
import { PER_PAGE } from './labelsPdf'

// Todas as etiquetas das bobinas em uso. Vêm marcadas as que ainda não foram impressas; imprimem-se
// várias de uma vez (18 por folha A4). Tocar numa bobina mostra só a etiqueta dela.
export function LabelsList({ spools, colors, onPrint, onClose }: {
  spools: Spool[]; colors: ColorDef[]
  onPrint: (spools: Spool[]) => void; onClose: () => void
}) {
  const list = useMemo(() => spools.filter(s => !s.finished_at).sort((a, b) => a.code.localeCompare(b.code)), [spools])
  const pending = list.filter(s => !s.label_printed_at)
  const [selected, setSelected] = useState<Set<string>>(() => new Set(pending.map(s => s.id)))
  const chosen = list.filter(s => selected.has(s.id))
  const sheets = Math.ceil(chosen.length / PER_PAGE)
  const toggle = (id: string) => setSelected(prev => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n })

  return (
    <Sheet title="Etiquetas" onClose={onClose}>
      <p style={{ fontSize: 14, color: 'var(--ink-soft)', lineHeight: 1.5, margin: '0 0 14px' }}>
        Marque as que quer imprimir: saem {PER_PAGE} por folha A4. Toque no código para ver só essa etiqueta.
      </p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
        <button onClick={() => setSelected(new Set(pending.map(s => s.id)))} style={chip(false)}>Por imprimir ({pending.length})</button>
        <button onClick={() => setSelected(new Set(list.map(s => s.id)))} style={chip(false)}>Todas ({list.length})</button>
        <button onClick={() => setSelected(new Set())} style={chip(false)}>Nenhuma</button>
      </div>

      {list.length === 0 && <p style={{ fontSize: 15, color: 'var(--ink-mute)' }}>Ainda não há bobinas registadas.</p>}
      <div style={{ background: 'var(--paper)', borderRadius: 14, overflow: 'hidden' }}>
        {list.map(s => {
          const bg = spoolSwatch(s, colors)
          const on = selected.has(s.id)
          return (
            <div key={s.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px', borderTop: '1px solid var(--rule)' }}>
              <button onClick={() => toggle(s.id)} aria-pressed={on} aria-label={`${on ? 'Desmarcar' : 'Marcar'} ${s.code}`}
                style={{ width: 28, height: 28, borderRadius: 8, flexShrink: 0, border: on ? 'none' : '1.5px solid var(--rule)', background: on ? 'var(--ink)' : 'transparent', color: '#fff', fontSize: 16, padding: 0 }}>
                {on ? '✓' : ''}
              </button>
              <span aria-hidden style={{ width: 30, height: 30, borderRadius: 8, background: bg, flexShrink: 0, border: isLight(s.color_hex ?? '#ccc') ? '1px solid rgba(43,39,34,0.18)' : 'none' }} />
              <button onClick={() => onPrint([s])} style={{ flex: 1, minWidth: 0, border: 'none', background: 'transparent', padding: 0, textAlign: 'left', fontFamily: 'inherit', fontVariantNumeric: 'lining-nums', color: 'var(--ink)' }}>
                <div style={{ fontSize: 15, fontWeight: 500 }}>{s.code} <span style={{ fontWeight: 400, fontSize: 12, color: s.label_printed_at ? 'var(--ink-mute)' : 'var(--terracotta)' }}>{s.label_printed_at ? '· impressa' : '· por imprimir'}</span></div>
                <div style={{ fontSize: 13, color: 'var(--ink-mute)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.material} · {s.color_label || s.color} · {kg(s.initial_g)}</div>
              </button>
              <span aria-hidden style={{ color: 'var(--ink-mute)' }}>›</span>
            </div>
          )
        })}
      </div>

      <div style={{ position: 'sticky', bottom: 0, paddingTop: 14, paddingBottom: 'calc(6px + env(safe-area-inset-bottom))', background: 'linear-gradient(transparent, var(--linen) 30%)' }}>
        <button onClick={() => onPrint(chosen)} disabled={chosen.length === 0} style={{ ...bigButton(true), opacity: chosen.length ? 1 : 0.45 }}>
          {chosen.length === 0 ? 'Marque as etiquetas' : `Imprimir ${chosen.length === 1 ? '1 etiqueta' : `${chosen.length} etiquetas`} · ${sheets === 1 ? '1 folha' : `${sheets} folhas`}`}
        </button>
      </div>
    </Sheet>
  )
}
