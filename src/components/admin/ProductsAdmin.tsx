import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { useIsMobile } from '../../hooks/useIsMobile'
import { cardStyle, inputStyle, labelStyle, ghostButton, primaryButton, Badge } from './ui'
import { money } from './types'
import { ProductEditor, type ProductRow } from './ProductEditor'
import { refreshShopProducts } from '../../lib/liveProducts'

// Produtos (tabela `products`): os do site são copiados do código a cada publicação; aqui pode mudar-se
// preço, descrição e fotos por cima (Editar), o peso (portes) e criar produtos novos numa secção da loja.

type Product = ProductRow

const effectivePrice = (p: Product) => (p.edit_price && p.price_override != null ? Number(p.price_override) : p.price)
const coverOf = (p: Product) => p.images_override?.[0] ?? p.img
const isEdited = (p: Product) => p.source === 'site' && (p.price_override != null || p.description_override != null || p.images_override != null)
const canOpen = (p: Product) => p.source === 'admin' || !!p.universo_id || p.edit_price

export function ProductsAdmin() {
  const mobile = useIsMobile()
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('all')
  const [syncing, setSyncing] = useState(false)
  const [syncMsg, setSyncMsg] = useState('')
  const [editing, setEditing] = useState<Product | 'new' | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    const { data, error: err } = await supabase.from('products').select('*').order('category').order('name')
    if (err) setError(err.message)
    setProducts((data ?? []).map(p => ({ ...p, price: Number(p.price), price_override: p.price_override == null ? null : Number(p.price_override) })) as Product[])
    setLoading(false)
  }, [])
  useEffect(() => { load() }, [load])

  const sync = async () => {
    setSyncing(true); setSyncMsg('')
    const { data, error: err } = await supabase.functions.invoke('checkout', { body: { action: 'sync_products' } })
    setSyncing(false)
    if (err || !data) { setSyncMsg('Não foi possível atualizar.'); return }
    setSyncMsg(data.synced ? `Atualizado: ${data.count} produtos.` : 'Já estava em dia.')
    load()
  }

  const saveWeight = async (p: Product, value: number | null) => {
    if (value === p.weight_override_g || (value === p.weight_g && p.weight_override_g == null)) return
    const override = value === p.weight_g ? null : value
    setProducts(list => list.map(x => x.id === p.id ? { ...x, weight_override_g: override } : x))
    const { error: err } = await supabase.from('products').update({ weight_override_g: override, updated_at: new Date().toISOString() }).eq('id', p.id)
    if (err) {
      setProducts(list => list.map(x => x.id === p.id ? p : x))
      setError(`Não foi possível guardar o peso de ${p.name}: ${err.message}`)
    }
  }

  const categories = useMemo(() => [...new Set(products.filter(p => p.active).map(p => p.category))], [products])
  const shown = products.filter(p => {
    if (category === 'inactive') return !p.active
    if (!p.active) return false
    if (category !== 'all' && p.category !== category) return false
    const q = query.trim().toLowerCase()
    return !q || p.name.toLowerCase().includes(q) || p.id.includes(q)
  })
  const lastSync = products.reduce((m, p) => (p.synced_at > m ? p.synced_at : m), '')
  const inactive = products.filter(p => !p.active).length

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
        <p style={{ fontSize: 12, color: 'var(--ink-mute)', lineHeight: 1.6, margin: 0, maxWidth: 640 }}>
          Lista dos produtos que se compram no site, copiada automaticamente a cada publicação.
          Em <strong>Editar</strong> muda preço, descrição e fotos (aparece logo na loja); em <strong>+ Novo produto</strong> cria um produto numa secção da loja.
          O <strong>peso com caixa</strong> é usado nos portes CTT.
          {lastSync && <> Última atualização: {new Date(lastSync).toLocaleString('pt-PT', { dateStyle: 'short', timeStyle: 'short' })}.</>}
        </p>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {syncMsg && <span style={{ fontSize: 11, color: 'var(--ink-mute)' }}>{syncMsg}</span>}
          <button onClick={sync} disabled={syncing} style={{ ...ghostButton, opacity: syncing ? 0.6 : 1 }}>{syncing ? 'A atualizar…' : 'Atualizar do site'}</button>
          <button onClick={() => setEditing('new')} style={primaryButton()}>+ Novo produto</button>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 16 }}>
        <input style={{ ...inputStyle, flex: '1 1 220px', width: 'auto' }} value={query} onChange={e => setQuery(e.target.value)} placeholder="Procurar produto…" />
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {[['all', 'Todos'], ...categories.map(c => [c, c]), ...(inactive ? [['inactive', `Fora do site (${inactive})`]] : [])].map(([id, label]) => (
            <button key={id} onClick={() => setCategory(id)} style={{
              ...ghostButton, padding: '6px 12px', fontSize: 10,
              background: category === id ? 'var(--ink)' : 'transparent', color: category === id ? '#fff' : 'var(--ink-soft)',
              borderColor: category === id ? 'var(--ink)' : 'var(--rule)',
            }}>{label}</button>
          ))}
        </div>
      </div>

      {error && <div role="alert" style={{ fontSize: 12, color: 'var(--terracotta)', marginBottom: 12 }}>{error}</div>}
      {loading && <div style={{ fontSize: 12, color: 'var(--ink-mute)' }}>A carregar…</div>}
      {!loading && products.length === 0 && (
        <div style={{ ...cardStyle, fontSize: 13, color: 'var(--ink-soft)' }}>
          Ainda não há produtos copiados. Carregue em <strong>Atualizar do site</strong>.
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {shown.map(p => (
          <div key={p.id} style={{ ...cardStyle, padding: mobile ? 10 : '10px 16px', display: 'grid', gridTemplateColumns: mobile ? '48px 1fr' : '56px minmax(0,1fr) 90px 170px 74px', gap: mobile ? 10 : 16, alignItems: 'center' }}>
            {coverOf(p)
              ? <img src={coverOf(p)!} alt="" loading="lazy" style={{ width: mobile ? 48 : 56, height: mobile ? 48 : 56, objectFit: 'cover', borderRadius: 6, background: 'var(--linen)' }} />
              : <div aria-hidden style={{ width: mobile ? 48 : 56, height: mobile ? 48 : 56, borderRadius: 6, background: 'var(--linen)' }} />}
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 14, color: 'var(--ink)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: mobile ? 'normal' : 'nowrap' }}>{p.name}</div>
              <div style={{ fontSize: 11, color: 'var(--ink-mute)', marginTop: 2, display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                <span>{p.category} · {p.id}</span>
                {p.source === 'admin' && <Badge tone="neutral">Criado no admin</Badge>}
                {isEdited(p) && <Badge tone="warn">Alterado no admin</Badge>}
              </div>
              {mobile && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 8 }}>
                  <span className="serif" style={{ fontSize: 16 }}>{money(effectivePrice(p))}</span>
                  <WeightInput product={p} onSave={v => saveWeight(p, v)} />
                  {canOpen(p) && <button onClick={() => setEditing(p)} style={{ ...ghostButton, padding: '6px 12px', fontSize: 10 }}>Editar</button>}
                </div>
              )}
            </div>
            {!mobile && <span className="serif" style={{ fontSize: 16, textAlign: 'right' }}>{money(effectivePrice(p))}</span>}
            {!mobile && <WeightInput product={p} onSave={v => saveWeight(p, v)} />}
            {!mobile && (canOpen(p)
              ? <button onClick={() => setEditing(p)} style={{ ...ghostButton, padding: '6px 12px', fontSize: 10 }}>Editar</button>
              : <span title="Variante com preço definido no código" style={{ fontSize: 10, color: 'var(--ink-mute)', textAlign: 'center' }}>—</span>)}
          </div>
        ))}
      </div>

      {editing && (
        <ProductEditor
          product={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); load(); refreshShopProducts() }}
        />
      )}
    </div>
  )
}

function WeightInput({ product, onSave }: { product: Product; onSave: (v: number | null) => void }) {
  const current = product.weight_override_g ?? product.weight_g
  const [draft, setDraft] = useState<string | null>(null)
  const commit = () => {
    if (draft == null) return
    const n = Math.round(Number(draft.replace(/\D/g, '')))
    setDraft(null)
    onSave(draft.trim() === '' ? null : n > 0 && n <= 50000 ? n : current)
  }
  return (
    <label style={{ display: 'flex', alignItems: 'center', gap: 6, justifyContent: 'flex-end' }}>
      <span style={{ ...labelStyle, marginBottom: 0, fontSize: 9 }}>Peso</span>
      <input
        aria-label={`Peso com caixa de ${product.name} (gramas)`}
        value={draft ?? String(current)}
        inputMode="numeric"
        onFocus={e => { setDraft(String(current)); e.currentTarget.select() }}
        onChange={e => setDraft(e.target.value.replace(/\D/g, '').slice(0, 5))}
        onBlur={commit}
        onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') { setDraft(null); e.currentTarget.blur() } }}
        style={{ ...inputStyle, width: 74, textAlign: 'right', padding: '7px 8px', fontWeight: product.weight_override_g != null ? 600 : 400 }}
      />
      <span style={{ fontSize: 11, color: 'var(--ink-mute)' }}>g</span>
      {product.weight_override_g != null && (
        <button
          onClick={() => onSave(null)}
          title={`Voltar ao peso do site (${product.weight_g} g)`}
          aria-label={`Voltar ao peso do site (${product.weight_g} g)`}
          style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: 'var(--ink-mute)', fontSize: 13, padding: 0 }}
        >↺</button>
      )}
    </label>
  )
}
