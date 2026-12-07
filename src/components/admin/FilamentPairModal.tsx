import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { Modal, inputStyle, ghostButton, primaryButton } from './ui'

// Aba Materiais → clicar nos gramas de um material × cor: as bobinas registadas (app Filamentos) e quanto
// resta em cada uma, para corrigir daqui. Usa a mesma função da app (filament_move), por isso fica no histórico
// e o "em stock" do site atualiza-se sozinho.

type Spool = { id: string; code: string; color_label: string | null; color_hex: string | null; brand: string; initial_g: number; remaining_g: number; photo_url: string | null }

export function FilamentPairModal({ material, color, onClose, onChanged }: { material: string; color: string; onClose: () => void; onChanged: () => void }) {
  const [spools, setSpools] = useState<Spool[]>([])
  const [loading, setLoading] = useState(true)
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [saved, setSaved] = useState('')
  const [confirmFinish, setConfirmFinish] = useState('')

  const load = useCallback(async () => {
    const { data, error: err } = await supabase.from('filament_spools')
      .select('id,code,color_label,color_hex,brand,initial_g,remaining_g,photo_url')
      .eq('material', material).eq('color', color).is('finished_at', null).order('code')
    if (err) setError(err.message)
    setSpools((data ?? []) as Spool[]); setLoading(false)
  }, [material, color])
  useEffect(() => { load() }, [load])

  const save = async (s: Spool, finish = false) => {
    const value = Number(drafts[s.id])
    if (!finish && (drafts[s.id] == null || !Number.isFinite(value) || value === s.remaining_g)) return
    setBusy(s.id); setError(''); setSaved('')
    const { error: err } = await supabase.rpc('filament_move', {
      p_spool: s.id, p_grams: null, p_set_remaining: finish ? null : value, p_finish: finish, p_note: 'Corrigido no admin',
    })
    setBusy('')
    if (err) { setError(`Não foi possível guardar ${s.code}: ${err.message}`); return }
    setDrafts(d => { const n = { ...d }; delete n[s.id]; return n })
    setSaved(finish ? `${s.code} dada como acabada.` : `${s.code} atualizada.`)
    await load(); onChanged()
  }

  const total = spools.reduce((n, s) => n + s.remaining_g, 0)

  return (
    <Modal title={`${material} · ${color}`} onClose={onClose} width={560}>
      <p style={{ fontSize: 12, color: 'var(--ink-mute)', lineHeight: 1.6, margin: '0 0 16px' }}>
        Bobinas registadas na app Filamentos. Corrija quanto resta em cada uma (em gramas); fica no histórico da bobina
        e o "em stock" desta cor no site atualiza-se sozinho.
      </p>
      {loading && <div style={{ fontSize: 13, color: 'var(--ink-mute)' }}>A carregar…</div>}
      {!loading && spools.length === 0 && <div style={{ fontSize: 13, color: 'var(--ink-soft)' }}>Não há bobinas em uso desta cor.</div>}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {spools.map(s => {
          const draft = drafts[s.id] ?? String(s.remaining_g)
          const dirty = drafts[s.id] != null && Number(drafts[s.id]) !== s.remaining_g
          const bg = s.color_hex ? (s.color_hex.includes(',') ? `linear-gradient(135deg, ${s.color_hex})` : s.color_hex) : 'var(--linen)'
          return (
            <div key={s.id} style={{ display: 'grid', gridTemplateColumns: '40px minmax(0,1fr) auto', gap: 12, alignItems: 'center', padding: '8px 0', borderTop: '1px solid var(--rule)' }}>
              {s.photo_url
                ? <img src={s.photo_url} alt="" style={{ width: 40, height: 40, borderRadius: 6, objectFit: 'cover' }} />
                : <span aria-hidden style={{ width: 40, height: 40, borderRadius: 6, background: bg, border: '1px solid var(--rule)' }} />}
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 14 }}>{s.code} <a href={`/filamentos/${s.code}`} target="_blank" rel="noreferrer" style={{ fontSize: 11, color: 'var(--ink-mute)' }}>abrir na app</a></div>
                <div style={{ fontSize: 11, color: 'var(--ink-mute)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {[s.color_label, s.brand, `de ${s.initial_g} g`].filter(Boolean).join(' · ')}
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <input aria-label={`Gramas restantes em ${s.code}`} value={draft} inputMode="numeric"
                  onChange={e => setDrafts(d => ({ ...d, [s.id]: e.target.value.replace(/\D/g, '').slice(0, 5) }))}
                  onKeyDown={e => { if (e.key === 'Enter') save(s) }}
                  style={{ ...inputStyle, width: 80, textAlign: 'right', padding: '7px 8px' }} />
                <span style={{ fontSize: 11, color: 'var(--ink-mute)' }}>g</span>
                {dirty
                  ? <button onClick={() => save(s)} disabled={busy === s.id} style={{ ...primaryButton(), padding: '7px 14px', fontSize: 10 }}>{busy === s.id ? '…' : 'Guardar'}</button>
                  : <button onClick={() => (confirmFinish === s.id ? (setConfirmFinish(''), save(s, true)) : setConfirmFinish(s.id))} disabled={busy === s.id} title="Dar a bobina como acabada"
                      style={{ ...ghostButton, padding: '7px 12px', fontSize: 10, color: 'var(--terracotta)', borderColor: confirmFinish === s.id ? 'var(--terracotta)' : 'var(--rule)' }}>
                      {confirmFinish === s.id ? 'Confirmar' : 'Acabou'}
                    </button>}
              </div>
            </div>
          )
        })}
      </div>
      {error && <div role="alert" style={{ fontSize: 12, color: 'var(--terracotta)', marginTop: 12 }}>{error}</div>}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 18, gap: 12 }}>
        <span style={{ fontSize: 12, color: saved ? 'rgb(40,120,60)' : 'var(--ink-soft)' }}>{saved || `Total: ${total >= 1000 ? `${(total / 1000).toFixed(2).replace('.', ',')} kg` : `${total} g`}`}</span>
        <button onClick={onClose} style={ghostButton}>Fechar</button>
      </div>
    </Modal>
  )
}
