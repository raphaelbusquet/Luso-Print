import { translate as t } from '../i18n/translate'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Announce } from '../components/layout/Announce'
import { Nav } from '../components/layout/Nav'
import { Footer } from '../components/layout/Footer'
import { AuthModal } from '../components/ui/AuthModal'
import { CartDrawer } from '../components/ui/CartDrawer'
import { FavoritesDrawer } from '../components/ui/FavoritesDrawer'
import { useCart } from '../context/CartContext'
import { useIsMobile } from '../hooks/useIsMobile'
import type { Landing } from '../data/landings'

// Página de entrada para uma pesquisa do Google (textos em src/data/landings.ts).
export function LandingPage({ landing: l }: { landing: Landing }) {
  const { count: cartCount } = useCart()
  const mobile = useIsMobile()
  const [authOpen, setAuthOpen] = useState(false)
  const [cartOpen, setCartOpen] = useState(false)
  const [favsOpen, setFavsOpen] = useState(false)
  const whatsapp = `https://wa.me/351928419522?text=${encodeURIComponent(t(l.whatsappText))}`

  return (
    <div>
      <Announce />
      <Nav
        onOpenAuth={() => setAuthOpen(true)}
        onOpenCart={() => setCartOpen(true)}
        onOpenFavorites={() => setFavsOpen(true)}
        cartCount={cartCount}
      />

      <section className="shell" style={{
        display: 'grid', gridTemplateColumns: mobile ? '1fr' : '1.05fr 1fr', gap: mobile ? 28 : 64,
        alignItems: 'center', padding: mobile ? '32px 0 48px' : '72px 0 96px',
      }}>
        <div>
          <div className="kicker" style={{ marginBottom: 18 }}>{t(l.kicker)}</div>
          <h1 className="serif" style={{ fontSize: mobile ? 40 : 'clamp(44px, 4.6vw, 68px)', lineHeight: 1.04, fontWeight: 400, margin: '0 0 22px' }}>{t(l.title)}</h1>
          <p style={{ color: 'var(--ink-soft)', lineHeight: 1.75, fontSize: 17, maxWidth: 560, margin: '0 0 32px' }}>{t(l.lead)}</p>
          <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', alignItems: 'center' }}>
            <Link to={l.cta.href} className="btn btn-solid">{t(l.cta.label)} <span className="arr" aria-hidden="true">→</span></Link>
            <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="btn-ghost">{t('Falar pelo WhatsApp')}</a>
          </div>
        </div>
        <img src={l.heroImg} alt={t(l.heroAlt)} fetchPriority="high" style={{ width: '100%', aspectRatio: '4/5', objectFit: 'cover', borderRadius: 3, background: 'var(--linen)' }} />
      </section>

      <section style={{ borderTop: '1px solid var(--rule)', padding: mobile ? '48px 0' : '88px 0' }}>
        <div className="shell">
          <h2 className="serif" style={{ fontSize: mobile ? 30 : 40, fontWeight: 400, margin: '0 0 36px' }}>{t('As nossas peças')}</h2>
          <div style={{ display: 'grid', gridTemplateColumns: mobile ? 'repeat(2, minmax(0, 1fr))' : `repeat(${Math.min(l.items.length, 4)}, minmax(0, 1fr))`, gap: mobile ? '24px 14px' : '36px 24px' }}>
            {l.items.map(item => (
              <Link key={item.href} to={item.href} className="catalog-card" style={{ display: 'block' }}>
                <img src={item.img} alt={t(item.name)} loading="lazy" style={{ width: '100%', aspectRatio: '4/5', objectFit: item.img.endsWith('.svg') ? 'contain' : 'cover', borderRadius: 3, background: 'var(--linen)' }} />
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, marginTop: 14 }}>
                  <h3 className="serif" style={{ fontSize: 19, fontWeight: 400, lineHeight: 1.2, margin: 0 }}>{t(item.name)}</h3>
                  {item.price && <span className="serif" style={{ fontSize: 17, flexShrink: 0 }}>{t(item.price)}</span>}
                </div>
                <p style={{ color: 'var(--ink-soft)', fontSize: 14, lineHeight: 1.6, margin: '8px 0 0' }}>{t(item.text)}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section style={{ background: 'var(--paper-2)', padding: mobile ? '48px 0' : '88px 0' }}>
        <div className="shell">
          <h2 className="serif" style={{ fontSize: mobile ? 30 : 40, fontWeight: 400, margin: '0 0 36px' }}>{t('Como funciona')}</h2>
          <ol style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gridTemplateColumns: mobile ? '1fr' : 'repeat(3, 1fr)', gap: mobile ? 24 : 40 }}>
            {l.steps.map((step, index) => (
              <li key={step.title}>
                <div className="serif" style={{ fontSize: 44, color: 'var(--terracotta)', lineHeight: 1 }}>{index + 1}</div>
                <h3 className="serif" style={{ fontSize: 22, fontWeight: 400, margin: '12px 0 8px' }}>{t(step.title)}</h3>
                <p style={{ color: 'var(--ink-soft)', lineHeight: 1.7, margin: 0 }}>{t(step.text)}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="shell" style={{ padding: mobile ? '48px 0 72px' : '88px 0 120px', maxWidth: 860 }}>
        <h2 className="serif" style={{ fontSize: mobile ? 30 : 40, fontWeight: 400, margin: '0 0 24px' }}>{t('Perguntas frequentes')}</h2>
        {l.faq.map(item => (
          <details key={item.q} style={{ borderBottom: '1px solid var(--rule)', padding: '18px 0' }}>
            <summary className="serif" style={{ fontSize: 20, cursor: 'pointer' }}>{t(item.q)}</summary>
            <p style={{ color: 'var(--ink-soft)', lineHeight: 1.75, margin: '12px 0 0' }}>{t(item.a)}</p>
          </details>
        ))}
        <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', alignItems: 'center', marginTop: 40 }}>
          <Link to={l.cta.href} className="btn btn-solid">{t(l.cta.label)} <span className="arr" aria-hidden="true">→</span></Link>
          <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="btn-ghost">{t('Falar pelo WhatsApp')}</a>
        </div>
      </section>

      <Footer />
      {authOpen && <AuthModal onClose={() => setAuthOpen(false)} />}
      <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} />
      <FavoritesDrawer open={favsOpen} onClose={() => setFavsOpen(false)} />
    </div>
  )
}
