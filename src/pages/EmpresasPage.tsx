import { formatPrice } from '../lib/formatPrice'
import { translate as t } from '../i18n/translate'
import { ProjetoExclusivo } from '../components/sections/ProjetoExclusivo'
import { BusinessProductModal } from '../components/ui/BusinessProductModal'
import { useState, useEffect } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { Announce } from '../components/layout/Announce'
import { Nav } from '../components/layout/Nav'
import { Footer } from '../components/layout/Footer'
import { AuthModal } from '../components/ui/AuthModal'
import { CartDrawer } from '../components/ui/CartDrawer'
import { CatalogFavoriteButton } from '../components/ui/CatalogFavoriteButton'
import { FavoritesDrawer } from '../components/ui/FavoritesDrawer'
import { useCart } from '../context/CartContext'
import { useIsMobile } from '../hooks/useIsMobile'
import { BUSINESS_SOLUTIONS, KEYCHAIN_PACKS, BUTTERFLY_KEYCHAIN_PRICES, CUSTOM_KEYCHAIN_MINIMUM_QUANTITY, EXCLUSIVE_KEYCHAIN_PRICES, isKeychainPackProduct, keychainPackVariant } from '../data/empresas'
import { useBusinessSolutions, useNailKitPrices } from '../lib/liveBeauty'

const BEAUTY_IDS = new Set(['kit-nail-instrutor', 'kit-3d-standard', 'kit-concova-convexa', 'kit-pedi-instrutor', 'kit-podologia', 'organizador-atendimento-f1'])
const BEAUTY_FILTERS = [
  { tag: 'LANÇAMENTO', label: 'Lançamentos' },
  { tag: 'EDIÇÃO LIMITADA', label: 'Edição Limitada' },
  { tag: 'PERSONALIZÁVEL', label: 'Personalizáveis' },
] as const
const COLLECTIONS = {
  beauty: { id: 'beauty', title: 'Beauty & Formação', products: BUSINESS_SOLUTIONS.filter(product => BEAUTY_IDS.has(product.id)) },
  marca: { id: 'marca', title: 'A sua marca em destaque', products: BUSINESS_SOLUTIONS.filter(product => !BEAUTY_IDS.has(product.id)) },
}

export function EmpresasPage() {
  const { hash, search } = useLocation()
  if (hash === '#beauty' || BEAUTY_IDS.has(hash.slice(1))) {
    return <Navigate replace to={{ pathname: '/beauty', search, hash: hash === '#beauty' ? '' : hash }} />
  }
  return <BusinessCollectionPage area="marca" />
}

export function BeautyPage() {
  return <BusinessCollectionPage area="beauty" />
}

function BusinessCollectionPage({ area }: { area: keyof typeof COLLECTIONS }) {
  // Preço, descrição e fotos com as alterações da aba Produtos do admin.
  const live = useBusinessSolutions()
  const nailKit = useNailKitPrices()
  const base = COLLECTIONS[area]
  const collection = { ...base, products: base.products.map(p => live.find(x => x.id === p.id) ?? p) }
  const isBeauty = area === 'beauty'
  const mobile = useIsMobile()
  const [selectedTag, setSelectedTag] = useState<(typeof BEAUTY_FILTERS)[number]['tag'] | null>(null)
  const products = isBeauty && selectedTag
    ? collection.products.filter(product => product.tag === selectedTag)
    : collection.products
  const [selectedSolution, setSelectedSolution] = useState<(typeof BUSINESS_SOLUTIONS)[number] | null>(null)
  const { hash } = useLocation()
  useEffect(() => {
    const solution = collection.products.find(item => `#${item.id}` === hash)
    setSelectedSolution(solution ?? null)
  }, [area, hash]) // eslint-disable-line react-hooks/exhaustive-deps
  // A janela aberta mostra sempre a versão mais recente (preço/fotos do admin chegam depois de abrir a página).
  const openSolution = selectedSolution && (collection.products.find(p => p.id === selectedSolution.id) ?? selectedSolution)
  const { count } = useCart()
  const [authOpen, setAuthOpen] = useState(false)
  const [cartOpen, setCartOpen] = useState(false)
  const [favsOpen, setFavsOpen] = useState(false)
  return (
    <>
      <Announce />
      <Nav onOpenAuth={() => setAuthOpen(true)} onOpenCart={() => setCartOpen(true)} onOpenFavorites={() => setFavsOpen(true)} cartCount={count} />
      {isBeauty && (
        <header style={{ borderBottom: '1px solid var(--rule)', textAlign: 'center', padding: mobile ? '16px 0' : '28px 0' }}>
          <div className="shell-wide">
            <div className="kicker" style={{ marginBottom: 4 }}>{t('Lusoprint')}</div>
            <h1 className="serif" style={{ fontSize: 32, fontWeight: 400, lineHeight: 1, margin: 0 }}>{t(collection.title)}</h1>
          </div>
        </header>
      )}
      <main className={isBeauty ? "shell-wide" : "shell"} style={{ paddingTop: isBeauty ? 0 : mobile ? 40 : 72, paddingBottom: 90 }}>
        {!isBeauty && (
          <>
            <Link to="/" className="kicker">{t("← Voltar ao início")}</Link>
            <header style={{ padding: '32px 0 36px', maxWidth: 900 }}>
              <span className="kicker">{t("IDENTIDADE · UTILIDADE · LIGAÇÃO")}</span>
              <h1 className="serif" style={{ fontSize: mobile ? 50 : 'clamp(56px, 6vw, 92px)', lineHeight: 1, fontWeight: 400, margin: '24px 0' }}>{t("Da Luso ")}<em style={{ color: 'var(--terracotta)' }}>{t("para sua empresa.")}</em></h1>
              <p style={{ maxWidth: 650, fontSize: 18, color: 'var(--ink-soft)', lineHeight: 1.7 }}>{t("Da primeira ideia à peça que entrega aos seus clientes. Explore as possibilidades e conte-nos o que imagina para a sua marca.")}</p>
              <p style={{ fontSize: 12, color: 'var(--ink-mute)' }}>{t("Imagens ilustrativas. Cada projeto é desenvolvido à medida, com orçamento sob consulta.")}</p>
              <a href="#projeto-exclusivo" className="btn-ghost" style={{ display: 'inline-block', marginTop: 12 }}>{t("Quero algo exclusivo →")}</a>
            </header>
          </>
        )}
        <section id={collection.id} className={isBeauty ? "beauty-catalog" : undefined} aria-label={t(collection.title)} style={{ paddingTop: isBeauty && !mobile ? 48 : 24, marginBottom: mobile ? 48 : 80, borderTop: isBeauty ? undefined : '1px solid var(--rule)', scrollMarginTop: 120 }}>
        {isBeauty && (
          <aside className="beauty-filters" aria-label={t('Filtros')}>
            <h2 className="kicker">{t('Novidades')}</h2>
            {BEAUTY_FILTERS.map(({ tag, label }) => {
              const total = collection.products.filter(product => product.tag === tag).length
              const active = selectedTag === tag
              return (
                <button key={tag} type="button" className="beauty-filter" aria-pressed={active} disabled={!total}
                  onClick={() => setSelectedTag(active ? null : tag)}>
                  <span className="beauty-filter-box" aria-hidden="true">{active && '✓'}</span>
                  <span>{t(label)}</span>
                  <span className="beauty-filter-count">{total}</span>
                </button>
              )
            })}
          </aside>
        )}
        <div style={{ display: 'grid', alignItems: 'start', gridTemplateColumns: mobile ? 'repeat(2, minmax(0, 1fr))' : 'repeat(3, minmax(0, 1fr))', gap: isBeauty ? (mobile ? '24px 14px' : '36px 24px') : mobile ? 20 : 28 }}>
          {t(products.map(solution => (
            <article className="catalog-card" style={{ position: 'relative' }} key={solution.id} id={solution.id}>
              <button type="button" onClick={() => setSelectedSolution(solution)} aria-haspopup="dialog" style={{ display: 'block', width: '100%', padding: 0, border: 0, background: 'transparent', color: 'inherit', textAlign: 'left', cursor: 'pointer' }}>
                <span className={isBeauty ? "beauty-card-media" : undefined} style={{ display: 'block', position: 'relative' }}>
                <img src={solution.image} alt={t(solution.title)} style={{ width: '100%', aspectRatio: '4/5', objectFit: BEAUTY_IDS.has(solution.id) ? 'cover' : 'contain', objectPosition: 'center', display: 'block', borderRadius: 4, background: 'var(--linen)' }} />
                  {isBeauty && solution.tag && (
                    <span className={`beauty-badge ${solution.tag === 'PERSONALIZÁVEL' ? 'beauty-badge-personal' : ''}`}>{t(solution.tag)}</span>
                  )}
                  <span className="catalog-details">{t((isBeauty || isKeychainPackProduct(solution.id) || solution.id === 'brindes' || solution.id === 'chaveiro-automotivo' || 'price' in solution) ? 'Ver detalhes' : 'Pedir orçamento')}</span>
                </span>
                <span className="catalog-card-info">
                  <span className="serif" role="heading" aria-level={2} style={{ fontSize: 17, lineHeight: 1.2 }}>{t(solution.title)}</span>
                  <span className="serif" style={{ fontSize: 17, flexShrink: 0, textAlign: 'right' }}>{solution.id === 'chaveiro-automotivo' || solution.id === 'brindes' ? (
                    <>
                      {formatPrice(solution.id === 'chaveiro-automotivo' ? EXCLUSIVE_KEYCHAIN_PRICES.standard : BUTTERFLY_KEYCHAIN_PRICES.standard)} {t('/ unidade')}
                      <small style={{ display: 'block', fontFamily: 'var(--sans)', fontSize: 11 }}>{t('Encomenda mínima de')} {CUSTOM_KEYCHAIN_MINIMUM_QUANTITY} {t('unidades')}</small>
                    </>
                  ) : isKeychainPackProduct(solution.id) ? <>{t('Desde')} {formatPrice(Math.min(keychainPackVariant(solution.id, KEYCHAIN_PACKS[0], false, false).price, keychainPackVariant(solution.id, KEYCHAIN_PACKS[0], true, false).price))} <small style={{ display: 'block', fontFamily: 'var(--sans)', fontSize: 11 }}>{KEYCHAIN_PACKS[0].quantity} {t('unidades')}</small></> : solution.id === 'kit-nail-instrutor' ? <>Desde {formatPrice(nailKit.from)}</> : solution.price === undefined ? t('Sob consulta') : solution.promotionalPrice === undefined ? formatPrice(solution.price) : <><s style={{ color: 'var(--ink-soft)', marginRight: 6 }}>{formatPrice(solution.price)}</s><strong>{formatPrice(solution.promotionalPrice)}</strong></>}</span>
                </span>
              </button>
              {isBeauty && <CatalogFavoriteButton id={solution.id} />}
            </article>
          )))}
        </div>
        </section>
        {!isBeauty && <ProjetoExclusivo />}
      </main>
      <Footer />
      {t(openSolution && <BusinessProductModal key={openSolution.id} solution={openSolution} onClose={() => setSelectedSolution(null)} />)}
      {t(authOpen && <AuthModal onClose={() => setAuthOpen(false)} />)}
      <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} />
      <FavoritesDrawer open={favsOpen} onClose={() => setFavsOpen(false)} />
    </>
  )
}
