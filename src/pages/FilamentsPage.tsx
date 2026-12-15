import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { rememberAuthReturn } from '../lib/authReturn'
import { useIsAdmin } from '../hooks/useIsAdmin'
import { MfaGate } from '../components/admin/MfaGate'
import { loadAll, markLabelsPrinted, kg, isLight, colorBg, spoolSwatch, type Spool, type ColorDef } from '../components/filaments/api'
import { Scanner } from '../components/filaments/Scanner'
import { ReceiveForm } from '../components/filaments/ReceiveForm'
import { SpoolView } from '../components/filaments/SpoolView'
import { Labels } from '../components/filaments/Labels'
import { LabelsList } from '../components/filaments/LabelsList'
import { bigButton } from '../components/filaments/ui'

// App de filamentos para o iPhone (lusoprint.com/filamentos → "Adicionar ao ecrã principal").
// Regista bobinas na chegada (foto + etiqueta QR) e desconta gramas ao usar; o "em stock" da aba
// Materiais do site segue estas bobinas (funções e gatilho em supabase/migrations/20261207120000_filaments.sql).

function useHomeScreenApp() {
  useEffect(() => {
    const added: HTMLElement[] = []
    const add = (tag: string, attrs: Record<string, string>) => {
      const el = document.createElement(tag)
      Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v))
      document.head.appendChild(el); added.push(el)
    }
    // O ícone e a cor do site (index.html) saem enquanto a app está aberta, para o iPhone usar os da app.
    const siteTags = [...document.head.querySelectorAll('link[rel="apple-touch-icon"], meta[name="theme-color"]')]
    siteTags.forEach(el => el.remove())
    add('link', { rel: 'manifest', href: '/filamentos.webmanifest' })
    add('link', { rel: 'apple-touch-icon', href: '/assets/brand/filamentos-app-180.png' })
    add('meta', { name: 'apple-mobile-web-app-capable', content: 'yes' })
    add('meta', { name: 'mobile-web-app-capable', content: 'yes' })
    add('meta', { name: 'apple-mobile-web-app-title', content: 'Filamentos' })
    add('meta', { name: 'apple-mobile-web-app-status-bar-style', content: 'default' })
    add('meta', { name: 'theme-color', content: '#E8E1D2' })
    const prevTitle = document.title
    document.title = 'Filamentos · Lusoprint'
    const viewport = document.querySelector('meta[name=viewport]')
    const prevViewport = viewport?.getAttribute('content') ?? ''
    viewport?.setAttribute('content', 'width=device-width, initial-scale=1, viewport-fit=cover')
    return () => { added.forEach(el => el.remove()); siteTags.forEach(el => document.head.appendChild(el)); document.title = prevTitle; viewport?.setAttribute('content', prevViewport) }
  }, [])
}

export function FilamentsPage() {
  useHomeScreenApp()
  const [user, setUser] = useState<{ id: string; email?: string } | null>(null)
  const [authChecked, setAuthChecked] = useState(false)
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) setUser({ id: data.user.id, email: data.user.email ?? undefined })
      setAuthChecked(true)
    })
  }, [])
  const { isAdmin, checked } = useIsAdmin(user?.id)

  if (!authChecked || !checked) return <div style={{ minHeight: '100vh', background: 'var(--linen)' }} />
  if (!isAdmin) {
    return (
      <div style={{ minHeight: '100vh', background: 'var(--linen)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 28, textAlign: 'center' }}>
        <div>
          <div className="serif" style={{ fontSize: 34, marginBottom: 10 }}>Filamentos</div>
          <p style={{ color: 'var(--ink-soft)', fontSize: 15, lineHeight: 1.6, margin: '0 0 26px' }}>
            {user ? `A conta ${user.email} não é de administrador da Lusoprint.` : 'Entre com a conta de administrador da Lusoprint.'}
          </p>
          {user
            ? <button onClick={() => supabase.auth.signOut({ scope: 'local' }).then(() => location.reload())} style={bigButton(false)}>Sair e entrar com outra conta</button>
            : <button onClick={() => { rememberAuthReturn(location.pathname); supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${location.origin}${location.pathname}` } }) }} style={bigButton(true)}>Entrar com Google</button>}
        </div>
      </div>
    )
  }
  return <MfaGate email={user?.email}><FilamentsApp /></MfaGate>
}

type View = { kind: 'home' } | { kind: 'scan' } | { kind: 'receive' } | { kind: 'labels'; spools: Spool[]; back?: 'list' } | { kind: 'labelsList' }

function FilamentsApp() {
  const navigate = useNavigate()
  const { code } = useParams()
  const [spools, setSpools] = useState<Spool[]>([])
  const [materials, setMaterials] = useState<string[]>([])
  const [colors, setColors] = useState<ColorDef[]>([])
  const [minG, setMinG] = useState(100)
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState('')
  const [view, setView] = useState<View>({ kind: 'home' })
  const [open, setOpen] = useState<string | null>(null) // material·cor aberto na lista
  const [showFinished, setShowFinished] = useState(false)

  const reload = useCallback(async () => {
    const r = await loadAll()
    setError(r.error); setSpools(r.spools); setMaterials(r.materials); setColors(r.colors); setMinG(r.minG); setLoaded(true)
  }, [])
  useEffect(() => { reload() }, [reload])
  // Ao voltar à app (estava em segundo plano), atualiza: a outra pessoa pode ter mexido.
  useEffect(() => {
    const onVisible = () => { if (document.visibilityState === 'visible') reload() }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [reload])

  const openCode = useCallback((c: string) => { setView({ kind: 'home' }); navigate(`/filamentos/${c}`) }, [navigate])
  const current = code ? spools.find(s => s.code === code.toUpperCase()) : undefined
  const hexOf = (c: string) => colors.find(x => x.name === c)?.hex ?? '#ccc'

  const active = spools.filter(s => !s.finished_at)
  const groups = useMemo(() => {
    const byMat = new Map<string, Map<string, Spool[]>>()
    for (const s of active) {
      if (!byMat.has(s.material)) byMat.set(s.material, new Map())
      const m = byMat.get(s.material)!
      m.set(s.color, [...(m.get(s.color) ?? []), s])
    }
    const order = (list: string[], key: string) => (list.indexOf(key) + 1 || 999)
    return [...byMat.entries()].sort((a, b) => order(materials, a[0]) - order(materials, b[0]))
      .map(([mat, cols]) => ({
        material: mat,
        colors: [...cols.entries()].sort((a, b) => order(colors.map(c => c.name), a[0]) - order(colors.map(c => c.name), b[0]))
          .map(([color, list]) => ({ color, list: list.sort((a, b) => a.remaining_g - b.remaining_g), total: list.reduce((n, s) => n + s.remaining_g, 0) })),
      }))
  }, [active, materials, colors])
  const low = groups.flatMap(g => g.colors.filter(c => c.total < minG * 3).map(c => ({ material: g.material, ...c })))
  const totalG = active.reduce((n, s) => n + s.remaining_g, 0)
  const lastSpool = spools[0]
  const unprinted = active.filter(s => !s.label_printed_at).length
  const printed = async (list: Spool[]) => {
    const at = await markLabelsPrinted(list.map(s => s.id))
    if (at) setSpools(all => all.map(s => (list.some(x => x.id === s.id) ? { ...s, label_printed_at: at } : s)))
  }

  return (
    <div style={{ minHeight: '100vh', background: 'var(--linen)', paddingBottom: 'calc(30px + env(safe-area-inset-bottom))', fontVariantNumeric: 'lining-nums' }}>
      <div style={{ maxWidth: 560, margin: '0 auto', padding: 'calc(22px + env(safe-area-inset-top)) 18px 0' }}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
          <h1 className="serif" style={{ fontSize: 38, fontWeight: 400, margin: 0 }}>Filamentos</h1>
          <span style={{ fontSize: 13, color: 'var(--ink-mute)' }}>{active.length} bobinas · {kg(totalG)}</span>
        </div>

        <div style={{ display: 'grid', gap: 10, marginTop: 20 }}>
          <button onClick={() => setView({ kind: 'scan' })} style={{ ...bigButton(true), padding: '22px 18px', fontSize: 18 }}>
            <span style={{ fontSize: 22 }}>⌗</span> Ler etiqueta · usar filamento
          </button>
          <button onClick={() => setView({ kind: 'receive' })} style={{ ...bigButton(false), padding: '20px 18px' }}>
            <span style={{ fontSize: 20 }}>＋</span> Chegou filamento
          </button>
          <button onClick={() => setView({ kind: 'labelsList' })} style={{ ...bigButton(false), padding: '16px 18px' }}>
            <span style={{ fontSize: 18 }}>▦</span> Etiquetas{unprinted > 0 ? ` · ${unprinted} por imprimir` : ''}
          </button>
        </div>

        {error && <p role="alert" style={{ color: 'var(--terracotta)', fontSize: 14 }}>{error}</p>}
        {!loaded && <p style={{ color: 'var(--ink-mute)', fontSize: 14, marginTop: 24 }}>A carregar…</p>}
        {loaded && active.length === 0 && (
          <p style={{ color: 'var(--ink-soft)', fontSize: 15, lineHeight: 1.6, marginTop: 26 }}>
            Ainda não há bobinas registadas. Quando chegar filamento, toque em <strong>Chegou filamento</strong>, tire a foto e
            imprima a etiqueta. Também pode registar já as bobinas que tem em casa.
          </p>
        )}

        {low.length > 0 && (
          <div style={{ marginTop: 26, background: 'rgba(201,130,110,0.10)', border: '1px solid rgba(201,130,110,0.35)', borderRadius: 14, padding: '12px 14px' }}>
            <div style={{ fontSize: 11, letterSpacing: '0.18em', textTransform: 'uppercase', color: 'var(--terracotta)', marginBottom: 8 }}>A acabar</div>
            {low.map(l => (
              <div key={l.material + l.color} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 15, padding: '4px 0' }}>
                <Dot hex={hexOf(l.color)} /> {l.material} <span style={{ textTransform: 'capitalize' }}>{l.color}</span>
                <span style={{ marginLeft: 'auto', color: l.total < minG ? 'var(--terracotta)' : 'var(--ink-soft)' }}>{kg(l.total)}{l.total < minG ? ' · fora do site' : ''}</span>
              </div>
            ))}
          </div>
        )}

        {groups.map(g => (
          <div key={g.material} style={{ marginTop: 26 }}>
            <h2 style={{ fontSize: 11, letterSpacing: '0.18em', textTransform: 'uppercase', color: 'var(--ink-mute)', fontWeight: 400, margin: '0 0 10px' }}>{g.material}</h2>
            <div style={{ background: 'var(--paper)', borderRadius: 14, overflow: 'hidden' }}>
              {g.colors.map((c, i) => {
                const key = `${g.material}·${c.color}`
                const isOpen = open === key
                return (
                  <div key={key} style={{ borderTop: i ? '1px solid var(--rule)' : 'none' }}>
                    <button onClick={() => setOpen(isOpen ? null : key)} aria-expanded={isOpen}
                      style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 12, padding: '14px 14px', border: 'none', background: 'transparent', fontFamily: 'inherit', fontSize: 16, color: 'var(--ink)', textAlign: 'left', cursor: 'pointer' }}>
                      <Dot hex={hexOf(c.color)} size={22} />
                      <span style={{ flex: 1, textTransform: 'capitalize' }}>{c.color}</span>
                      <span style={{ color: c.total < minG ? 'var(--terracotta)' : 'var(--ink)' }}>{kg(c.total)}</span>
                      <span style={{ fontSize: 13, color: 'var(--ink-mute)', minWidth: 54, textAlign: 'right' }}>{c.list.length} {c.list.length === 1 ? 'bobina' : 'bobinas'}</span>
                    </button>
                    {isOpen && c.list.map(s => <SpoolRow key={s.id} s={s} bg={spoolSwatch(s, colors)} onOpen={() => openCode(s.code)} />)}
                  </div>
                )
              })}
            </div>
          </div>
        ))}

        {spools.some(s => s.finished_at) && (
          <div style={{ marginTop: 26 }}>
            <button onClick={() => setShowFinished(v => !v)} style={{ border: 'none', background: 'transparent', fontFamily: 'inherit', fontSize: 14, color: 'var(--ink-mute)', padding: 0, textDecoration: 'underline' }}>
              {showFinished ? 'Esconder' : 'Ver'} bobinas acabadas ({spools.filter(s => s.finished_at).length})
            </button>
            {showFinished && (
              <div style={{ background: 'var(--paper)', borderRadius: 14, overflow: 'hidden', marginTop: 10 }}>
                {spools.filter(s => s.finished_at).map(s => <SpoolRow key={s.id} s={s} bg={spoolSwatch(s, colors)} onOpen={() => openCode(s.code)} />)}
              </div>
            )}
          </div>
        )}

        <p style={{ fontSize: 12, color: 'var(--ink-mute)', lineHeight: 1.6, marginTop: 30 }}>
          Cada material × cor com bobinas registadas aparece no site como em stock enquanto houver pelo menos {minG} g.
          No iPhone: Partilhar → Adicionar ao ecrã principal, para abrir como app.
        </p>
      </div>

      {view.kind === 'scan' && <Scanner onCode={openCode} onClose={() => setView({ kind: 'home' })} />}
      {view.kind === 'receive' && (
        <ReceiveForm materials={materials} last={{ material: lastSpool?.material, brand: lastSpool?.brand }}
          onClose={() => setView({ kind: 'home' })}
          onDone={created => { reload(); setView({ kind: 'labels', spools: created }) }} />
      )}
      {code && loaded && !current && view.kind === 'home' && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 30, background: 'var(--linen)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 28, textAlign: 'center' }}>
          <div>
            <p style={{ fontSize: 17 }}>Não encontrei a bobina {code.toUpperCase()}.</p>
            <button onClick={() => navigate('/filamentos')} style={bigButton(true)}>Voltar</button>
          </div>
        </div>
      )}
      {current && view.kind === 'home' && (
        <SpoolView spool={current} colors={colors}
          onChange={s => setSpools(list => list.map(x => (x.id === s.id ? s : x)))}
          onLabel={() => setView({ kind: 'labels', spools: [current] })}
          onClose={() => navigate('/filamentos')} />
      )}
      {view.kind === 'labelsList' && <LabelsList spools={spools} colors={colors} onPrint={list => setView({ kind: 'labels', spools: list, back: 'list' })} onClose={() => setView({ kind: 'home' })} />}
      {view.kind === 'labels' && <Labels spools={view.spools} colors={colors} onPrinted={printed} onClose={() => setView(view.back === 'list' ? { kind: 'labelsList' } : { kind: 'home' })} />}
    </div>
  )
}

function Dot({ hex, size = 14 }: { hex: string; size?: number }) {
  return <span aria-hidden style={{ width: size, height: size, borderRadius: '50%', background: colorBg(hex), flexShrink: 0, border: isLight(hex) ? '1px solid rgba(43,39,34,0.2)' : 'none', display: 'inline-block' }} />
}

function SpoolRow({ s, bg, onOpen }: { s: Spool; bg: string; onOpen: () => void }) {
  const pct = Math.max(0, Math.min(100, (s.remaining_g / Math.max(1, s.initial_g)) * 100))
  return (
    <button onClick={onOpen} style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px 10px 48px', border: 'none', borderTop: '1px solid var(--rule)', background: 'rgba(43,39,34,0.02)', fontFamily: 'inherit', fontSize: 15, color: 'var(--ink)', textAlign: 'left', cursor: 'pointer' }}>
      {s.photo_url
        ? <img src={s.photo_url} alt="" style={{ width: 38, height: 38, borderRadius: 8, objectFit: 'cover' }} />
        : <span aria-hidden style={{ width: 38, height: 38, borderRadius: 8, background: bg, flexShrink: 0, border: '1px solid rgba(43,39,34,0.12)' }} />}
      <span style={{ fontWeight: 500 }}>{s.code}</span>
      <span style={{ flex: 1, minWidth: 0, fontSize: 13, color: 'var(--ink-mute)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.brand}</span>
      <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
        <span>{kg(s.remaining_g)}</span>
        <span style={{ width: 54, height: 4, borderRadius: 9, background: 'rgba(43,39,34,0.1)', overflow: 'hidden' }}>
          <span style={{ display: 'block', width: `${pct}%`, height: '100%', background: pct < 15 ? 'var(--terracotta)' : 'rgb(60,150,85)' }} />
        </span>
      </span>
      <span aria-hidden style={{ color: 'var(--ink-mute)' }}>›</span>
    </button>
  )
}
