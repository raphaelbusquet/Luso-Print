import { useEffect, useState } from 'react'
import { move, loadMovements, kg, isLight, type Spool, type Movement, type ColorDef } from './api'
import { Sheet, bigButton, chip, fieldLabel, textInput } from './ui'

const KIND: Record<Movement['kind'], string> = { in: 'Chegou', use: 'Usado', adjust: 'Corrigido', finish: 'Acabou' }

// Ficha de uma bobina: quanto resta, descontar o que vai usar, dar como acabada, corrigir e histórico.
export function SpoolView({ spool, colors, onChange, onLabel, onClose }: {
  spool: Spool; colors: ColorDef[]
  onChange: (s: Spool) => void; onLabel: () => void; onClose: () => void
}) {
  const [grams, setGrams] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [flash, setFlash] = useState('')
  const [confirmFinish, setConfirmFinish] = useState(false)
  const [fixing, setFixing] = useState(false)
  const [fixValue, setFixValue] = useState('')
  const [history, setHistory] = useState<Movement[]>([])

  useEffect(() => { loadMovements(spool.id).then(setHistory) }, [spool.id, spool.remaining_g])

  const hex = colors.find(c => c.name === spool.color)?.hex ?? '#ccc'
  const pct = Math.max(0, Math.min(100, (spool.remaining_g / Math.max(1, spool.initial_g)) * 100))
  const finished = !!spool.finished_at
  const g = Number(grams)

  const run = async (op: Parameters<typeof move>[1], msg: string) => {
    setBusy(true); setError('')
    try {
      const s = await move(spool.id, op)
      onChange(s)
      setGrams(''); setNote(''); setConfirmFinish(false); setFixing(false); setFixValue('')
      setFlash(msg); setTimeout(() => setFlash(''), 2600)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally { setBusy(false) }
  }

  return (
    <Sheet title={spool.code} onClose={onClose} right={<button onClick={onLabel} style={{ ...chip(false), padding: '8px 12px', fontSize: 13 }}>Etiqueta</button>}>
      <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
        {spool.photo_url
          ? <img src={spool.photo_url} alt="" style={{ width: 96, height: 96, objectFit: 'cover', borderRadius: 14, flexShrink: 0 }} />
          : <div aria-hidden style={{ width: 96, height: 96, borderRadius: 14, background: hex, flexShrink: 0, border: isLight(hex) ? '1px solid var(--rule)' : 'none' }} />}
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 18, color: 'var(--ink)' }}>{spool.material}</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4, fontSize: 15, color: 'var(--ink-soft)' }}>
            <span style={{ width: 14, height: 14, borderRadius: '50%', background: hex, border: '1px solid rgba(43,39,34,0.2)' }} />
            {spool.color}{spool.color_label ? ` · ${spool.color_label}` : ''}
          </div>
          <div style={{ fontSize: 13, color: 'var(--ink-mute)', marginTop: 4 }}>
            {spool.brand} · chegou {new Date(spool.received_at).toLocaleDateString('pt-PT')}
          </div>
        </div>
      </div>

      <div style={{ marginTop: 22, background: 'var(--paper)', borderRadius: 14, padding: 16 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
          <span className="serif" style={{ fontSize: 36 }}>{kg(spool.remaining_g)}</span>
          <span style={{ fontSize: 14, color: 'var(--ink-mute)' }}>de {kg(spool.initial_g)}</span>
        </div>
        <div style={{ height: 10, borderRadius: 99, background: 'rgba(43,39,34,0.08)', marginTop: 10, overflow: 'hidden' }}>
          <div style={{ width: `${pct}%`, height: '100%', background: pct < 15 ? 'var(--terracotta)' : 'rgb(60,150,85)', transition: 'width 300ms' }} />
        </div>
        {finished && <div style={{ marginTop: 10, fontSize: 14, color: 'var(--terracotta)' }}>Bobina acabada em {new Date(spool.finished_at!).toLocaleDateString('pt-PT')}</div>}
      </div>

      {flash && <div role="status" style={{ marginTop: 14, padding: '12px 14px', borderRadius: 10, background: 'rgba(60,160,80,0.12)', color: 'rgb(40,120,60)', fontSize: 15 }}>{flash}</div>}
      {error && <p role="alert" style={{ color: 'var(--terracotta)', fontSize: 14 }}>{error}</p>}

      {!finished && <>
        <div style={fieldLabel}>Vou usar (gramas)</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {[25, 50, 100, 250].map(v => <button key={v} onClick={() => setGrams(String(v))} style={chip(g === v)}>{v} g</button>)}
        </div>
        <input style={{ ...textInput, marginTop: 10, fontSize: 22, textAlign: 'center' }} value={grams} inputMode="numeric" placeholder="0 g"
          onChange={e => setGrams(e.target.value.replace(/\D/g, '').slice(0, 5))} aria-label="Gramas a usar" />
        <input style={{ ...textInput, marginTop: 8 }} value={note} onChange={e => setNote(e.target.value)} maxLength={200} placeholder="Para quê? (opcional, ex.: encomenda LP-…)" />
        <p style={{ fontSize: 12, color: 'var(--ink-mute)', margin: '8px 2px 0', lineHeight: 1.5 }}>O Bambu Studio / Bambu Handy mostra os gramas da impressão antes de começar.</p>
        <button onClick={() => run({ use: g, note }, `Descontados ${g} g.`)} disabled={!g || busy} style={{ ...bigButton(true), marginTop: 12, opacity: g && !busy ? 1 : 0.45 }}>
          {busy ? 'A guardar…' : g ? `Descontar ${g} g` : 'Escreva os gramas'}
        </button>

        <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
          <button onClick={() => (confirmFinish ? run({ finish: true }, 'Bobina dada como acabada.') : setConfirmFinish(true))} disabled={busy}
            style={{ ...bigButton(false), flex: 1, fontSize: 15, color: 'var(--terracotta)', borderColor: confirmFinish ? 'var(--terracotta)' : 'var(--rule)' }}>
            {confirmFinish ? 'Toque de novo: acabou' : 'Acabou'}
          </button>
          <button onClick={() => { setFixing(f => !f); setFixValue(String(spool.remaining_g)) }} style={{ ...bigButton(false), flex: 1, fontSize: 15 }}>Corrigir</button>
        </div>
      </>}

      {(fixing || finished) && (
        <div style={{ marginTop: 14, background: 'var(--paper)', borderRadius: 14, padding: 14 }}>
          <div style={{ fontSize: 14, color: 'var(--ink-soft)', marginBottom: 8 }}>
            {finished ? 'Afinal ainda tem filamento? Indique quanto resta:' : 'Quanto resta mesmo (g)? Se pesar a bobina, tire o peso da bobina vazia.'}
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <input style={{ ...textInput, flex: 1 }} value={fixValue} inputMode="numeric" onChange={e => setFixValue(e.target.value.replace(/\D/g, '').slice(0, 5))} placeholder="g" />
            <button onClick={() => run({ set: Number(fixValue) }, 'Valor corrigido.')} disabled={fixValue === '' || busy} style={{ ...chip(true), opacity: fixValue === '' ? 0.45 : 1 }}>Guardar</button>
          </div>
        </div>
      )}

      {history.length > 0 && <>
        <div style={fieldLabel}>Histórico</div>
        <div style={{ background: 'var(--paper)', borderRadius: 14 }}>
          {history.map((m, i) => (
            <div key={m.id} style={{ padding: '11px 14px', borderTop: i ? '1px solid var(--rule)' : 'none', display: 'flex', justifyContent: 'space-between', gap: 10, fontSize: 14 }}>
              <div style={{ minWidth: 0 }}>
                <div>{KIND[m.kind]} {m.kind !== 'in' && <span style={{ color: m.grams < 0 ? 'var(--terracotta)' : 'rgb(40,120,60)' }}>{m.grams > 0 ? '+' : ''}{m.grams} g</span>}</div>
                <div style={{ fontSize: 12, color: 'var(--ink-mute)' }}>
                  {new Date(m.created_at).toLocaleString('pt-PT', { dateStyle: 'short', timeStyle: 'short' })}{m.created_by ? ` · ${m.created_by.split('@')[0]}` : ''}{m.note ? ` · ${m.note}` : ''}
                </div>
              </div>
              <div style={{ color: 'var(--ink-mute)', whiteSpace: 'nowrap' }}>{kg(m.remaining_after)}</div>
            </div>
          ))}
        </div>
      </>}
    </Sheet>
  )
}
