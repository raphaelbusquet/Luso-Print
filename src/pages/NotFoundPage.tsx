import { translate as t } from '../i18n/translate'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Announce } from '../components/layout/Announce'
import { Nav } from '../components/layout/Nav'
import { Footer } from '../components/layout/Footer'
import { AuthModal } from '../components/ui/AuthModal'
import { CartDrawer } from '../components/ui/CartDrawer'
import { FavoritesDrawer } from '../components/ui/FavoritesDrawer'
import { useCart } from '../context/CartContext'

// Endereço que não existe. A Vercel já responde 404 (vercel.json só reescreve rotas conhecidas);
// esta página é o que a pessoa vê.
export function NotFoundPage() {
  const { count: cartCount } = useCart()
  const [authOpen, setAuthOpen] = useState(false)
  const [cartOpen, setCartOpen] = useState(false)
  const [favsOpen, setFavsOpen] = useState(false)
  useEffect(() => { document.title = t('Página não encontrada') + ' | Lusoprint' }, [])

  return (
    <div>
      <Announce />
      <Nav
        onOpenAuth={() => setAuthOpen(true)}
        onOpenCart={() => setCartOpen(true)}
        onOpenFavorites={() => setFavsOpen(true)}
        cartCount={cartCount}
      />
      <div className="shell" style={{ padding: '120px 0', textAlign: 'center' }}>
        <div className="kicker" style={{ marginBottom: 12 }}>404</div>
        <h1 className="serif" style={{ fontSize: 44, lineHeight: 1.1, fontWeight: 400, margin: '0 0 18px' }}>{t('Página não encontrada')}</h1>
        <p style={{ color: 'var(--ink-soft)', marginBottom: 36 }}>{t('O endereço que procura não existe ou mudou de lugar.')}</p>
        <div style={{ display: 'flex', gap: 14, justifyContent: 'center', flexWrap: 'wrap' }}>
          <Link to="/" className="btn-ghost">{t('Página inicial')}</Link>
          <Link to="/loja" className="btn-ghost">{t('Ver a loja')}</Link>
        </div>
      </div>
      <Footer />
      {authOpen && <AuthModal onClose={() => setAuthOpen(false)} />}
      <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} />
      <FavoritesDrawer open={favsOpen} onClose={() => setFavsOpen(false)} />
    </div>
  )
}
