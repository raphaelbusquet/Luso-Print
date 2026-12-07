import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useMaterials } from '../context/MaterialsContext'
import { AddMaterialModal, AddColorModal } from '../components/admin/MaterialModals'
import { OrdersAdmin } from '../components/admin/OrdersAdmin'
import { CustomersAdmin } from '../components/admin/CustomersAdmin'
import { NewsletterAdmin } from '../components/admin/NewsletterAdmin'
import { AnalyticsAdmin } from '../components/admin/AnalyticsAdmin'
import { ProductsAdmin } from '../components/admin/ProductsAdmin'
import { FilamentPairModal } from '../components/admin/FilamentPairModal'
import { useIsAdmin } from '../hooks/useIsAdmin'
import { MfaGate } from '../components/admin/MfaGate'

type User = { id: string; email?: string }

const materialBtn: React.CSSProperties = {
  padding: '9px 18px', borderRadius: 999, border: '1px solid var(--ink)', background: 'transparent',
  color: 'var(--ink)', cursor: 'pointer', fontSize: 10, letterSpacing: '0.16em',
  textTransform: 'uppercase', fontFamily: 'inherit', whiteSpace: 'nowrap',
}

const isLight = (hex: string) => {
  const n = parseInt(hex.slice(1), 16)
  return ((n >> 16) & 255) * 0.299 + ((n >> 8) & 255) * 0.587 + (n & 255) * 0.114 > 225
}

export function AdminPage() {
  const [user, setUser] = useState<User | null>(null)
  const [authChecked, setAuthChecked] = useState(false)
  const [tab, setTab] = useState<'materials' | 'orders' | 'customers' | 'products' | 'newsletter' | 'analytics'>('orders')
  const [openOrderId, setOpenOrderId] = useState<string | null>(null)
  const [openCustomerId, setOpenCustomerId] = useState<string | null>(null)
  const { rows, setAvailable, loading, materials, colors, addMaterial, addColor } = useMaterials()
  const [showAddMaterial, setShowAddMaterial] = useState(false)
  const [showAddColor, setShowAddColor] = useState(false)
  const [pending, setPending] = useState<Record<string, boolean>>({})
  const [saving, setSaving] = useState(false)
  // Gramas por material × cor vindos da app Filamentos (/filamentos); esses pares atualizam o stock sozinhos.
  const [filamentStock, setFilamentStock] = useState<Record<string, number>>({})
  const [filamentPair, setFilamentPair] = useState<{ material: string; color: string } | null>(null)
  const loadFilamentStock = () => {
    supabase.from('filament_stock').select('material,color,remaining_g').then(({ data }) => {
      setFilamentStock(Object.fromEntries((data ?? []).map(r => [`${r.material}:${r.color}`, Number(r.remaining_g ?? 0)])))
    })
  }
  useEffect(() => { if (tab === 'materials') loadFilamentStock() }, [tab])

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) setUser({ id: data.user.id, email: data.user.email ?? undefined })
      setAuthChecked(true)
    })
  }, [])

  const { isAdmin, checked: adminChecked } = useIsAdmin(user?.id)

  const pendingKey = (material: string, color: string) => `${material}:${color}`

  const getAvailable = (material: string, color: string) => {
    const key = pendingKey(material, color)
    if (key in pending) return pending[key]
    const row = rows.find(r => r.material === material && r.color === color)
    return row ? row.available : true
  }

  const toggle = (material: string, color: string) => {
    const key = pendingKey(material, color)
    const current = getAvailable(material, color)
    setPending(prev => ({ ...prev, [key]: !current }))
  }

  const toggleRow = (material: string) => {
    const allAvail = colors.every(c => getAvailable(material, c.name))
    setPending(prev => {
      const next = { ...prev }
      colors.forEach(c => { next[pendingKey(material, c.name)] = !allAvail })
      return next
    })
  }

  const pendingCount = Object.keys(pending).length

  const handleSave = async () => {
    setSaving(true)
    for (const [key, value] of Object.entries(pending)) {
      const [material, color] = key.split(':')
      await setAvailable(material, color, value)
    }
    setPending({})
    setSaving(false)
  }

  const unavailableCount = (() => {
    const base = rows.filter(r => !r.available).length
    let delta = 0
    for (const [key, value] of Object.entries(pending)) {
      const [material, color] = key.split(':')
      const original = rows.find(r => r.material === material && r.color === color)?.available ?? true
      if (original && !value) delta++
      if (!original && value) delta--
    }
    return base + delta
  })()

  if (!authChecked || !adminChecked) return null

  if (!isAdmin) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--paper)' }}>
        <div style={{ textAlign: 'center', padding: 40 }}>
          <div className="serif" style={{ fontSize: 26, fontWeight: 400, marginBottom: 12 }}>Acesso restrito</div>
          <div style={{ color: 'var(--ink-soft)', fontSize: 14, marginBottom: 32 }}>
            Esta página é exclusiva para administradores.
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, alignItems: 'center' }}>
            {!user && (
              <button
                onClick={() => supabase.auth.signInWithOAuth({
                  provider: 'google',
                  options: { redirectTo: window.location.origin + '/admin' },
                })}
                style={{
                  padding: '12px 28px', background: 'var(--ink)', color: '#fff',
                  border: 'none', borderRadius: 999, cursor: 'pointer',
                  fontSize: 11, letterSpacing: '0.18em', textTransform: 'uppercase',
                  fontFamily: 'inherit',
                }}
              >
                Entrar com Google
              </button>
            )}
            <Link to="/" style={{ fontSize: 11, letterSpacing: '0.14em', color: 'var(--ink-mute)', textTransform: 'uppercase' }}>
              ← Voltar ao site
            </Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <MfaGate email={user?.email}>
    <div style={{ minHeight: '100vh', background: 'var(--linen)' }}>

      {/* Top bar */}
      <div style={{
        background: 'var(--paper)', borderBottom: '1px solid var(--rule)',
        padding: '0 32px', height: 56,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
          <span className="serif" style={{ fontSize: 17, fontWeight: 400, letterSpacing: '0.02em' }}>
            Lusoprint
          </span>
          <span style={{ color: 'var(--rule)', fontSize: 16 }}>·</span>
          <span style={{ fontSize: 10, letterSpacing: '0.28em', textTransform: 'uppercase', color: 'var(--ink-mute)' }}>
            Admin
          </span>
        </div>
        <Link
          to="/"
          style={{
            display: 'flex', alignItems: 'center', gap: 6,
            fontSize: 11, letterSpacing: '0.16em', textTransform: 'uppercase',
            color: 'var(--ink-soft)', transition: 'color 150ms',
          }}
          onMouseEnter={e => ((e.currentTarget as HTMLAnchorElement).style.color = 'var(--ink)')}
          onMouseLeave={e => ((e.currentTarget as HTMLAnchorElement).style.color = 'var(--ink-soft)')}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
            <path d="M19 12H5M5 12l7-7M5 12l7 7" />
          </svg>
          Voltar ao site
        </Link>
      </div>

      {/* Content */}
      <div style={{ maxWidth: 1140, margin: '0 auto', padding: 'clamp(20px, 4vw, 40px) clamp(12px, 3vw, 32px)' }}>

        {/* Tabs */}
        <div style={{ display: 'flex', gap: 0, marginBottom: 36, borderBottom: '1px solid var(--rule)', overflowX: 'auto' }}>
          {(['orders', 'customers', 'products', 'newsletter', 'materials', 'analytics'] as const).map(t => (
            <button
              key={t}
              onClick={() => setTab(t)}
              style={{
                padding: '12px clamp(12px, 3vw, 24px)', border: 'none', background: 'transparent', whiteSpace: 'nowrap',
                cursor: 'pointer', fontFamily: 'inherit',
                fontSize: 11, letterSpacing: '0.18em', textTransform: 'uppercase',
                color: tab === t ? 'var(--ink)' : 'var(--ink-mute)',
                borderBottom: tab === t ? '2px solid var(--ink)' : '2px solid transparent',
                marginBottom: -1, transition: 'color 150ms',
              }}
            >
              {t === 'materials' ? 'Materiais' : t === 'customers' ? 'Clientes' : t === 'newsletter' ? 'Newsletter' : t === 'analytics' ? 'Analytics' : t === 'products' ? 'Produtos' : 'Pedidos'}
            </button>
          ))}
        </div>

        {tab === 'orders' && (
          <OrdersAdmin
            initialOrderId={openOrderId}
            onInitialConsumed={() => setOpenOrderId(null)}
            onOpenCustomer={id => { setOpenCustomerId(id); setTab('customers') }}
          />
        )}

        {tab === 'newsletter' && <NewsletterAdmin />}
        {tab === 'analytics' && <AnalyticsAdmin />}
        {tab === 'products' && <ProductsAdmin />}

        {tab === 'customers' && (
          <CustomersAdmin
            initialCustomerId={openCustomerId}
            onInitialConsumed={() => setOpenCustomerId(null)}
            onOpenOrder={id => { setOpenOrderId(id); setTab('orders') }}
          />
        )}

        {tab === 'materials' && (<>
        {/* Header */}
        <div style={{ marginBottom: 36, display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
          <div>
            <div className="serif" style={{ fontSize: 30, fontWeight: 400, marginBottom: 6 }}>
              Gestão de materiais
            </div>
            <div style={{ fontSize: 12, color: 'var(--ink-mute)', lineHeight: 1.6 }}>
              {user?.email}<br />
              Os pares com gramas por baixo seguem as bobinas da app <a href="/filamentos" style={{ color: 'inherit' }}>Filamentos</a> e mudam sozinhos.
            </div>
          </div>

          {/* Stats */}
          <div style={{ display: 'flex', gap: 12 }}>
            <div style={{
              padding: '12px 20px', background: 'var(--paper)', borderRadius: 8,
              border: '1px solid var(--rule)', textAlign: 'center',
            }}>
              <div style={{ fontSize: 22, fontFamily: 'var(--serif)', color: 'rgb(50,140,70)' }}>
                {materials.length * colors.length - unavailableCount}
              </div>
              <div style={{ fontSize: 9, letterSpacing: '0.2em', textTransform: 'uppercase', color: 'var(--ink-mute)', marginTop: 2 }}>
                Em stock
              </div>
            </div>
            {unavailableCount > 0 && (
              <div style={{
                padding: '12px 20px', background: 'rgba(201,130,110,0.06)', borderRadius: 8,
                border: '1px solid rgba(201,130,110,0.3)', textAlign: 'center',
              }}>
                <div style={{ fontSize: 22, fontFamily: 'var(--serif)', color: 'var(--terracotta)' }}>
                  {unavailableCount}
                </div>
                <div style={{ fontSize: 9, letterSpacing: '0.2em', textTransform: 'uppercase', color: 'var(--terracotta)', marginTop: 2, opacity: 0.8 }}>
                  Fora de stock
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Legend + ações */}
        <div style={{ display: 'flex', gap: 16, marginBottom: 20, alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', gap: 20, fontSize: 11, color: 'var(--ink-soft)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <div style={{ width: 16, height: 16, borderRadius: 4, background: 'rgba(60,160,80,0.10)', border: '1.5px solid rgba(60,160,80,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <span style={{ fontSize: 10, color: 'rgb(50,140,70)' }}>✓</span>
            </div>
            Em stock
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <div style={{ width: 16, height: 16, borderRadius: 4, background: 'rgba(201,130,110,0.12)', border: '1.5px solid rgba(201,130,110,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <span style={{ fontSize: 10, color: 'var(--terracotta)' }}>✕</span>
            </div>
            Fora de stock
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button onClick={() => setShowAddMaterial(true)} style={materialBtn}>+ Novo material</button>
          <button onClick={() => setShowAddColor(true)} style={materialBtn}>+ Nova cor</button>
        </div>
        </div>
        {showAddMaterial && <AddMaterialModal onClose={() => setShowAddMaterial(false)} onAdd={addMaterial} />}
        {showAddColor && <AddColorModal onClose={() => setShowAddColor(false)} onAdd={addColor} />}
        {filamentPair && <FilamentPairModal {...filamentPair} onClose={() => setFilamentPair(null)} onChanged={loadFilamentStock} />}

        {loading ? (
          <div style={{ color: 'var(--ink-mute)', fontSize: 13, padding: '40px 0' }}>A carregar…</div>
        ) : (
          <div style={{ overflowX: 'auto', borderRadius: 10, boxShadow: '0 2px 12px rgba(43,39,34,0.07)' }}>
            <table style={{ borderCollapse: 'collapse', background: 'var(--paper)', width: '100%' }}>
              <thead>
                <tr style={{ background: 'rgba(43,39,34,0.03)' }}>
                  <th style={{
                    padding: '14px 20px', textAlign: 'left',
                    fontSize: 10, letterSpacing: '0.24em', textTransform: 'uppercase',
                    color: 'var(--ink-mute)', borderBottom: '1px solid var(--rule)',
                    whiteSpace: 'nowrap', minWidth: 120,
                    position: 'sticky', left: 0, zIndex: 2,
                    background: 'rgba(246,243,238,0.97)',
                  }}>
                    Material
                  </th>
                  {colors.map(c => (
                    <th key={c.name} style={{
                      padding: '10px 6px', textAlign: 'center', verticalAlign: 'middle',
                      borderBottom: '1px solid var(--rule)', whiteSpace: 'nowrap',
                    }}>
                      <div style={{
                        width: 22, height: 22, borderRadius: '50%', background: c.hex,
                        border: isLight(c.hex) ? '1px solid rgba(43,39,34,0.15)' : 'none',
                        boxShadow: '0 1px 4px rgba(43,39,34,0.14)',
                        margin: '0 auto 5px',
                      }} />
                      <span style={{ fontSize: 9, letterSpacing: '0.08em', color: 'var(--ink-mute)', textTransform: 'capitalize', display: 'block' }}>
                        {c.name}
                      </span>
                    </th>
                  ))}
                  <th style={{ padding: '10px 8px', borderBottom: '1px solid var(--rule)', whiteSpace: 'nowrap', textAlign: 'center' }}>
                    <span style={{ fontSize: 9, letterSpacing: '0.08em', color: 'var(--ink-mute)', textTransform: 'uppercase' }}>Linha</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {materials.map((mat, idx) => (
                  <tr key={mat} style={{ background: idx % 2 === 0 ? 'transparent' : 'rgba(43,39,34,0.018)' }}>
                    <td style={{
                      padding: '11px 20px', fontSize: 12, color: 'var(--ink)',
                      borderBottom: '1px solid var(--rule)', fontWeight: 500,
                      whiteSpace: 'nowrap', letterSpacing: '0.02em',
                      position: 'sticky', left: 0, zIndex: 1,
                      background: idx % 2 === 0 ? 'var(--paper)' : 'rgb(244,241,237)',
                    }}>
                      {mat}
                    </td>
                    {colors.map(c => {
                      const avail = getAvailable(mat, c.name)
                      const isDirty = pendingKey(mat, c.name) in pending
                      return (
                        <td key={c.name} style={{ padding: '7px 6px', textAlign: 'center', borderBottom: '1px solid var(--rule)', position: 'relative' }}>
                          <button
                            onClick={() => toggle(mat, c.name)}
                            title={avail ? 'Em stock — clique para marcar fora de stock' : 'Fora de stock — clique para repor'}
                            style={{
                              width: 34, height: 34, borderRadius: 6,
                              background: avail ? 'rgba(60,160,80,0.10)' : 'rgba(201,130,110,0.12)',
                              border: isDirty
                                ? '2px dashed var(--terracotta)'
                                : avail ? '1.5px solid rgba(60,160,80,0.45)' : '1.5px solid rgba(201,130,110,0.5)',
                              cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                              transition: 'all 160ms',
                            }}
                            aria-label={`${mat} ${c.name}: ${avail ? 'disponível' : 'indisponível'}`}
                          >
                            {avail
                              ? <span style={{ fontSize: 14, color: 'rgb(50,140,70)', lineHeight: 1 }}>✓</span>
                              : <span style={{ fontSize: 14, color: 'var(--terracotta)', lineHeight: 1 }}>✕</span>
                            }
                          </button>
                          {`${mat}:${c.name}` in filamentStock && (
                            // Selo por cima da borda de baixo do quadrado: não muda a altura da linha nem desloca o botão.
                            // Clicar abre as bobinas desse material × cor para corrigir os gramas.
                            <button type="button" onClick={() => setFilamentPair({ material: mat, color: c.name })}
                              title="Ver e corrigir as bobinas (app Filamentos)" aria-label={`Bobinas de ${mat} ${c.name}`} style={{
                              position: 'absolute', left: '50%', bottom: 1, transform: 'translateX(-50%)', cursor: 'pointer', fontFamily: 'inherit',
                              fontSize: 8.5, lineHeight: '12px', padding: '0 4px', borderRadius: 6, whiteSpace: 'nowrap',
                              color: 'var(--ink-soft)', background: 'var(--paper)', border: '1px solid var(--rule)',
                            }}>
                              {(() => { const g = filamentStock[`${mat}:${c.name}`]; return g >= 1000 ? `${(g / 1000).toFixed(1).replace(/\.0$/, '').replace('.', ',')} kg` : `${g} g` })()}
                            </button>
                          )}
                        </td>
                      )
                    })}
                    <td style={{ padding: '7px 8px', textAlign: 'center', borderBottom: '1px solid var(--rule)' }}>
                      {(() => {
                        const allAvail = colors.every(c => getAvailable(mat, c.name))
                        const anyDirty = colors.some(c => pendingKey(mat, c.name) in pending)
                        return (
                          <button
                            onClick={() => toggleRow(mat)}
                            title={allAvail ? 'Marcar toda a linha fora de stock' : 'Repor toda a linha'}
                            style={{
                              width: 34, height: 34, borderRadius: 6,
                              background: allAvail ? 'rgba(60,160,80,0.10)' : 'rgba(201,130,110,0.12)',
                              border: anyDirty
                                ? '2px dashed var(--terracotta)'
                                : allAvail ? '1.5px solid rgba(60,160,80,0.45)' : '1.5px solid rgba(201,130,110,0.5)',
                              cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                              transition: 'all 160ms',
                            }}
                          >
                            {allAvail
                              ? <span style={{ fontSize: 11, color: 'rgb(50,140,70)', lineHeight: 1 }}>✓✓</span>
                              : <span style={{ fontSize: 11, color: 'var(--terracotta)', lineHeight: 1 }}>✕✕</span>
                            }
                          </button>
                        )
                      })()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Save button */}
        <div style={{ marginTop: 24, display: 'flex', justifyContent: 'flex-end' }}>
          <button
            onClick={handleSave}
            disabled={pendingCount === 0 || saving}
            style={{
              padding: '13px 32px', borderRadius: 999, border: 'none',
              background: pendingCount > 0 ? 'var(--ink)' : 'var(--rule)',
              color: pendingCount > 0 ? '#fff' : 'var(--ink-mute)',
              cursor: pendingCount > 0 ? 'pointer' : 'default',
              fontSize: 11, letterSpacing: '0.18em', textTransform: 'uppercase',
              fontFamily: 'inherit', transition: 'all 200ms',
            }}
          >
            {saving ? 'A guardar…' : pendingCount > 0 ? `Guardar alterações (${pendingCount})` : 'Guardar alterações'}
          </button>
        </div>
        </>)}
      </div>
    </div>
    </MfaGate>
  )
}
