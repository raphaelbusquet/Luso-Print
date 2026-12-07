import { BiblicalProductGrid } from '../components/sections/BiblicalProductGrid'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Announce } from '../components/layout/Announce'
import { Footer } from '../components/layout/Footer'
import { Nav } from '../components/layout/Nav'
import { AuthModal } from '../components/ui/AuthModal'
import { CartDrawer } from '../components/ui/CartDrawer'
import { FavoritesDrawer } from '../components/ui/FavoritesDrawer'
import { useCart } from '../context/CartContext'
import { translate as t } from '../i18n/translate'

export function BiblicalCollectionPage() {
  const { count } = useCart()
  const [authOpen, setAuthOpen] = useState(false)
  const [cartOpen, setCartOpen] = useState(false)
  const [favsOpen, setFavsOpen] = useState(false)

  return (
    <>
      <Announce />
      <Nav onOpenAuth={() => setAuthOpen(true)} onOpenCart={() => setCartOpen(true)} onOpenFavorites={() => setFavsOpen(true)} cartCount={count} />
      <main className="shell-wide biblical-collection">
        <Link to="/loja/natal" className="kicker">{t('← Coleção de Natal')}</Link>
        <header className="biblical-collection-intro">
          <h1 className="serif">{t('Coleção Bíblica — A Vida de Jesus')}</h1>
          <p>{t('A história começa com o nascimento de Jesus e continua com os seus milagres e outras passagens da Bíblia. Peças em 3D para contar estas histórias em família e partilhar a fé ao longo de todo o ano.')}</p>
        </header>
        <BiblicalProductGrid />
      </main>
      <Footer />
      {authOpen && <AuthModal onClose={() => setAuthOpen(false)} />}
      <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} />
      <FavoritesDrawer open={favsOpen} onClose={() => setFavsOpen(false)} />
    </>
  )
}
