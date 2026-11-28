import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { useIsMobile } from '../../hooks/useIsMobile'
import { formatDate } from './types'
import { inputStyle, ghostButton, linkButton, cardStyle, primaryButton, Badge, Modal, Field, downloadCsv } from './ui'
import { isValidEmail, normalizeEmail } from '../../lib/validation'

type Subscriber = {
  id: string
  email: string
  status: 'subscribed' | 'unsubscribed'
  source: 'newsletter_form' | 'checkout' | 'admin' | 'import'
  consent_at: string | null
  unsubscribed_at: string | null
  resend_contact_id: string | null
  customer_id: string | null
  created_at: string
}

const SOURCE_LABEL: Record<Subscriber['source'], string> = {
  newsletter_form: 'Formulário',
  checkout: 'Checkout',
  admin: 'Admin',
  import: 'Importado',
}

type Filter = 'subscribed' | 'unsubscribed' | 'all'

function AddSubscriberModal({ existing, onClose, onSaved }: {
  existing: Subscriber[]
  onClose: () => void
  onSaved: (row: Subscriber) => void
}) {
  const [email, setEmail] = useState('')
  const [consent, setConsent] = useState(false)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const save = async () => {
    setError('')
    if (!isValidEmail(email)) { setError('E-mail inválido.'); return }
    if (!consent) { setError('Confirme que a pessoa deu consentimento.'); return }
    const clean = normalizeEmail(email)
    const current = existing.find(r => r.email === clean)
    if (current?.status === 'subscribed') { setError('Este e-mail já está subscrito.'); return }
    setSaving(true)
    const row = { email: clean, status: 'subscribed', source: 'admin', consent_at: new Date().toISOString() }
    // Se já existia como cancelado, volta a subscrever com o novo consentimento.
    const { data, error: err } = current
      ? await supabase.from('newsletter').update(row).eq('id', current.id).select().single()
      : await supabase.from('newsletter').insert(row).select().single()
    setSaving(false)
    if (err) { setError(err.code === '23505' ? 'Este e-mail já está na lista.' : err.message); return }
    onSaved(data)
    onClose()
  }

  return (
    <Modal title="Adicionar e-mail" onClose={onClose} width={460}>
      <Field label="E-mail">
        <input
          style={inputStyle} type="email" value={email} autoFocus placeholder="email@exemplo.com"
          onChange={e => { setEmail(e.target.value); setError('') }}
          onKeyDown={e => { if (e.key === 'Enter') save() }}
        />
      </Field>
      <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start', fontSize: 12, color: 'var(--ink-soft)', lineHeight: 1.5, marginTop: 16, cursor: 'pointer' }}>
        <input type="checkbox" checked={consent} onChange={e => { setConsent(e.target.checked); setError('') }} style={{ marginTop: 2 }} />
        <span>A pessoa autorizou receber novidades e promoções da Lusoprint por e-mail (por exemplo, por mensagem ou presencialmente).</span>
      </label>
      {error && <div style={{ fontSize: 12, color: 'var(--terracotta)', marginTop: 12 }}>{error}</div>}
      <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end', marginTop: 22 }}>
        <button onClick={onClose} style={ghostButton}>Cancelar</button>
        <button onClick={save} disabled={saving} style={primaryButton(!saving)}>{saving ? 'A guardar…' : 'Adicionar'}</button>
      </div>
    </Modal>
  )
}

export function NewsletterAdmin() {
  const isMobile = useIsMobile()
  const [rows, setRows] = useState<Subscriber[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<Filter>('subscribed')
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const [showAdd, setShowAdd] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    supabase.from('newsletter').select('*').order('created_at', { ascending: false })
      .then(({ data, error: err }) => {
        if (err) setError(err.message)
        if (data) setRows(data)
        setLoading(false)
      })
  }, [])

  const counts = useMemo(() => ({
    subscribed: rows.filter(r => r.status === 'subscribed').length,
    unsubscribed: rows.filter(r => r.status === 'unsubscribed').length,
    all: rows.length,
    synced: rows.filter(r => r.status === 'subscribed' && r.resend_contact_id).length,
  }), [rows])

  const filtered = rows.filter(r =>
    (filter === 'all' || r.status === filter) &&
    (!search.trim() || r.email.includes(search.trim().toLowerCase())),
  )

  const unsubscribe = async (id: string) => {
    setError('')
    const { data, error: err } = await supabase.from('newsletter').update({ status: 'unsubscribed' }).eq('id', id).select().single()
    if (err) { setError(err.message); return }
    setRows(prev => prev.map(r => r.id === id ? data : r))
    setConfirmId(null)
  }

  const exportCsv = () => downloadCsv(
    `lusoprint-newsletter-${new Date().toISOString().slice(0, 10)}.csv`,
    ['E-mail', 'Estado', 'Origem', 'Consentimento', 'Cancelado em'],
    filtered.map(r => [
      r.email, r.status === 'subscribed' ? 'Subscrito' : 'Cancelado', SOURCE_LABEL[r.source] ?? r.source,
      formatDate(r.consent_at, true), r.unsubscribed_at ? formatDate(r.unsubscribed_at, true) : '',
    ]),
  )

  return (
    <div>
      <div style={{ ...cardStyle, marginBottom: 20, display: 'flex', gap: 28, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', gap: 28, flexWrap: 'wrap' }}>
          {([['Subscritos', counts.subscribed], ['No Resend', counts.synced], ['Cancelados', counts.unsubscribed]] as [string, number][]).map(([k, v]) => (
            <div key={k}>
              <div className="serif" style={{ fontSize: 28 }}>{v}</div>
              <div style={{ fontSize: 10, letterSpacing: '0.2em', textTransform: 'uppercase', color: 'var(--ink-mute)' }}>{k}</div>
            </div>
          ))}
        </div>
        <a href="https://resend.com/broadcasts" target="_blank" rel="noreferrer" style={{ ...ghostButton, textDecoration: 'none' }}>
          Escrever campanha no Resend ↗
        </a>
      </div>

      <div style={{ display: 'flex', gap: 12, marginBottom: 16, alignItems: 'center', flexWrap: isMobile ? 'wrap' : 'nowrap' }}>
        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Pesquisar e-mail…"
          style={{ ...inputStyle, flex: 1, minWidth: 200, borderRadius: 8, padding: '11px 14px' }}
        />
        <button onClick={exportCsv} disabled={filtered.length === 0} style={{ ...ghostButton, borderRadius: 8 }}>Exportar CSV</button>
        <button onClick={() => setShowAdd(true)} style={{ ...primaryButton(), borderRadius: 8 }}>+ Adicionar e-mail</button>
      </div>

      <div style={{ display: 'flex', gap: 8, marginBottom: 20, flexWrap: 'wrap' }}>
        {([['subscribed', 'Subscritos'], ['unsubscribed', 'Cancelados'], ['all', 'Todos']] as [Filter, string][]).map(([k, label]) => (
          <button key={k} onClick={() => setFilter(k)} style={{
            ...ghostButton, padding: '7px 14px', fontSize: 10,
            background: filter === k ? 'var(--ink)' : 'transparent',
            color: filter === k ? '#fff' : 'var(--ink-soft)',
            borderColor: filter === k ? 'var(--ink)' : 'var(--rule)',
          }}>{label} · {counts[k]}</button>
        ))}
      </div>

      {error && <div style={{ fontSize: 12, color: 'var(--terracotta)', marginBottom: 12 }}>{error}</div>}

      {loading ? (
        <div style={{ color: 'var(--ink-mute)', fontSize: 13, padding: '40px 0' }}>A carregar…</div>
      ) : filtered.length === 0 ? (
        <div style={{ color: 'var(--ink-mute)', fontSize: 13, padding: '40px 0', textAlign: 'center' }}>Ninguém nesta lista.</div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {filtered.map(r => (
            <div key={r.id} style={{
              display: 'flex', alignItems: isMobile ? 'flex-start' : 'center', justifyContent: 'space-between',
              flexDirection: isMobile ? 'column' : 'row', gap: 10,
              padding: '12px 18px', background: 'var(--paper)', borderRadius: 8, border: '1px solid var(--rule)',
            }}>
              <div style={{ minWidth: 0, maxWidth: '100%' }}>
                <div style={{ fontSize: 13, color: 'var(--ink)', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.email}</div>
                <div style={{ fontSize: 11, color: 'var(--ink-mute)', marginTop: 3 }}>
                  {SOURCE_LABEL[r.source] ?? r.source} · consentimento {formatDate(r.consent_at)}
                  {r.unsubscribed_at ? ` · cancelou ${formatDate(r.unsubscribed_at)}` : ''}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexShrink: 0 }}>
                <Badge tone={r.status === 'subscribed' ? 'ok' : 'neutral'}>{r.status === 'subscribed' ? 'Subscrito' : 'Cancelado'}</Badge>
                {r.status === 'subscribed' && (confirmId === r.id ? (
                  <>
                    <button onClick={() => unsubscribe(r.id)} style={{ ...linkButton, fontSize: 10, color: 'var(--terracotta)' }}>Confirmar</button>
                    <button onClick={() => setConfirmId(null)} style={{ ...linkButton, fontSize: 10 }}>Não</button>
                  </>
                ) : (
                  <button onClick={() => setConfirmId(r.id)} style={{ ...linkButton, fontSize: 10 }}>Cancelar subscrição</button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {showAdd && (
        <AddSubscriberModal
          existing={rows}
          onClose={() => setShowAdd(false)}
          onSaved={row => setRows(prev => [row, ...prev.filter(r => r.id !== row.id)])}
        />
      )}

      <p style={{ fontSize: 11, color: 'var(--ink-mute)', marginTop: 20, lineHeight: 1.6 }}>
        Só entra aqui quem deu consentimento (formulário da newsletter, caixa no checkout ou adicionado aqui com autorização). Quem cancela pelo link do e-mail
        fica "Cancelado" automaticamente. Para voltar a receber, a pessoa subscreve de novo no site ou é adicionada aqui com nova autorização.
      </p>
    </div>
  )
}
