import { translate as t } from './i18n/translate'
import { useState, lazy, Suspense } from 'react'
import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { ScrollToTop } from './components/ScrollToTop'
import { CartProvider, useCart } from './context/CartContext'
import { FavoritesProvider } from './context/FavoritesContext'
import { Announce } from './components/layout/Announce'
import { Nav } from './components/layout/Nav'
import { Footer } from './components/layout/Footer'
import { SeasonalHero } from './components/sections/SeasonalHero'
import { Universos } from './components/sections/Universos'
import { Edito } from './components/sections/Edito'
import { Empresas } from './components/sections/Empresas'
import { BeautyPage, EmpresasPage } from './pages/EmpresasPage'
import { Diario } from './components/sections/Diario'
import { Newsletter } from './components/sections/Newsletter'
import { Contacto } from './components/sections/Contacto'
import { AuthModal } from './components/ui/AuthModal'
import { CartDrawer } from './components/ui/CartDrawer'
import { FavoritesDrawer } from './components/ui/FavoritesDrawer'
import { BiblicalCollectionPage } from './pages/BiblicalCollectionPage'
import { ShopPage } from './pages/ShopPage'
import { ProfilePage } from './pages/ProfilePage'
import { DiarioPage } from './pages/DiarioPage'
import { DiarioPostPage } from './pages/DiarioPostPage'
import { TermosPage } from './pages/TermosPage'
import { CookieBanner } from './components/ui/CookieBanner'
import { MaterialsProvider } from './context/MaterialsContext'
import { CheckoutPage } from './pages/CheckoutPage'
import { OrderPage } from './pages/OrderPage'
import { useAuthReturn } from './lib/authReturn'
import { RouteSeo } from './seo/RouteSeo'
import { NotFoundPage } from './pages/NotFoundPage'
import { LandingPage } from './pages/LandingPage'
import { LANDINGS } from './data/landings'

function HomePage() {
  const [authOpen, setAuthOpen] = useState(false)
  const [cartOpen, setCartOpen] = useState(false)
  const [favsOpen, setFavsOpen] = useState(false)
  const { count } = useCart()

  return (
    <div id="top">
      <Announce />
      <Nav
        onOpenAuth={() => setAuthOpen(true)}
        onOpenCart={() => setCartOpen(true)}
        onOpenFavorites={() => setFavsOpen(true)}
        cartCount={count}
      />
      <SeasonalHero />
      <Universos />
      <Empresas />
      <Edito />
      <Diario />
      <Newsletter />
      <Contacto />
      <Footer />
      {t(authOpen && <AuthModal onClose={() => setAuthOpen(false)} />)}
      <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} />
      <FavoritesDrawer open={favsOpen} onClose={() => setFavsOpen(false)} />
    </div>
  )
}

// Painel de administração: só é descarregado quando alguém abre /admin (não pesa no site dos clientes).
const AdminPage = lazy(() => import('./pages/AdminPage').then(m => ({ default: m.AdminPage })))

// App de filamentos (iPhone): carregada à parte, com o leitor de QR, para não pesar no site.
const FilamentsPage = lazy(() => import('./pages/FilamentsPage').then(m => ({ default: m.FilamentsPage })))

function AppInner() {
  const { pathname } = useLocation()
  useAuthReturn()
  return (
    <>
    <ScrollToTop />
    <RouteSeo />
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/loja/brinquedos" element={<Navigate to="/loja/bebes" replace />} />
      <Route path="/loja/*" element={<ShopPage />} />
      <Route path="/perfil" element={<ProfilePage />} />
      <Route path="/diario" element={<DiarioPage />} />
      <Route path="/diario/:id" element={<DiarioPostPage />} />
      <Route path="/termos" element={<TermosPage />} />
      <Route path="/checkout" element={<CheckoutPage />} />
      <Route path="/encomenda/:token" element={<OrderPage />} />
      <Route path="/natal" element={<Navigate to="/loja/natal" replace />} />
      <Route path="/colecao-biblica" element={<BiblicalCollectionPage />} />
      <Route path="/beauty" element={<BeautyPage />} />
      <Route path="/empresas" element={<EmpresasPage />} />
      <Route path="/admin" element={<Suspense fallback={null}><AdminPage /></Suspense>} />
      <Route path="/filamentos" element={<Suspense fallback={null}><FilamentsPage /></Suspense>} />
      <Route path="/filamentos/:code" element={<Suspense fallback={null}><FilamentsPage /></Suspense>} />
      {LANDINGS.map(l => <Route key={l.path} path={l.path} element={<LandingPage landing={l} />} />)}
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
    {!pathname.startsWith('/filamentos') && <CookieBanner />}
</>
  )
}

export function App() {
  return (
    <MaterialsProvider>
      <CartProvider>
        <FavoritesProvider>
          <AppInner />
        </FavoritesProvider>
      </CartProvider>
    </MaterialsProvider>
  )
}
