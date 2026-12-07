import { BUSINESS_SOLUTIONS, businessContact, isKeychainPackProduct } from '../data/empresas'
import { translate as t } from '../i18n/translate'
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Announce } from '../components/layout/Announce'
import { Nav } from '../components/layout/Nav'
import { Footer } from '../components/layout/Footer'
import { AuthModal } from '../components/ui/AuthModal'
import { CartDrawer } from '../components/ui/CartDrawer'
import { FavoritesDrawer } from '../components/ui/FavoritesDrawer'
import { useCart } from '../context/CartContext'
import { useIsMobile } from '../hooks/useIsMobile'
import { getOrderStatus, payOrderOnline, claimPayment, euro, type PublicOrder } from '../lib/checkout'

const KEYCHAIN_PACK_IMAGES = BUSINESS_SOLUTIONS.filter(product => isKeychainPackProduct(product.id)).map(product => product.image)

const STATUS_LABEL: Record<string, string> = {
  received: 'Pedido recebido',
  processed: 'Pedido processado',
  preparing: 'Em preparação',
  shipped: 'Enviado',
  delivered: 'Entregue',
}

function CopyRow({ k, v, copy }: { k: string; v: string; copy?: string }) {
  const [done, setDone] = useState(false)
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: '10px 0', borderBottom: '1px solid var(--rule)' }}>
      <span style={{ fontSize: 12, color: 'var(--ink-mute)' }}>{t(k)}</span>
      <span style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
        <strong style={{ fontSize: 15, color: 'var(--ink)', fontWeight: 500, wordBreak: 'break-all', textAlign: 'right' }}>{v}</strong>
        {copy && (
          <button
            onClick={() => { navigator.clipboard?.writeText(copy).then(() => { setDone(true); setTimeout(() => setDone(false), 1500) }).catch(() => {}) }}
            style={{ border: '1px solid var(--rule)', background: 'transparent', borderRadius: 999, padding: '4px 10px', fontSize: 10, letterSpacing: '0.12em', textTransform: 'uppercase', cursor: 'pointer', color: 'var(--ink-soft)', fontFamily: 'inherit', flexShrink: 0 }}
          >{t(done ? 'Copiado' : 'Copiar')}</button>
        )}
      </span>
    </div>
  )
}

export function OrderPage() {
  const mobile = useIsMobile()
  const { token = '' } = useParams()
  const [params] = useSearchParams()
  const { count } = useCart()
  const [authOpen, setAuthOpen] = useState(false)
  const [cartOpen, setCartOpen] = useState(false)
  const [favsOpen, setFavsOpen] = useState(false)
  const [order, setOrder] = useState<PublicOrder | null>(null)
  const [canPay, setCanPay] = useState(false)
  const [error, setError] = useState('')
  const [paying, setPaying] = useState(false)
  const [claiming, setClaiming] = useState(false)
  const [claimError, setClaimError] = useState('')
  const [polls, setPolls] = useState(0)
  const returnedFromStripe = params.get('pagamento') === 'ok'

  const load = useCallback(() =>
    getOrderStatus(token)
      .then(r => { setOrder(r.order); setCanPay(r.can_pay_online) })
      .catch((e: Error) => setError(e.message)), [token])

  useEffect(() => { load() }, [load])

  // Voltou do Stripe: o webhook pode demorar uns segundos a confirmar.
  useEffect(() => {
    if (!returnedFromStripe || !order || order.payment_status !== 'pending' || polls >= 10) return
    const id = setTimeout(() => { setPolls(p => p + 1); load() }, 3000)
    return () => clearTimeout(id)
  }, [returnedFromStripe, order, polls, load])

  const pay = async () => {
    setPaying(true)
    try {
      const r = await payOrderOnline(token)
      window.location.href = r.redirect
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro')
      setPaying(false)
    }
  }

  const claim = async () => {
    setClaiming(true)
    setClaimError('')
    try {
      const r = await claimPayment(token)
      setOrder(r.order)
    } catch (e) {
      setClaimError(e instanceof Error ? e.message : 'Erro')
    }
    setClaiming(false)
  }

  const page = (children: ReactNode) => (
    <>
      <Announce />
      <Nav onOpenAuth={() => setAuthOpen(true)} onOpenCart={() => setCartOpen(true)} onOpenFavorites={() => setFavsOpen(true)} cartCount={count} />
      <main style={{ background: 'var(--linen)', padding: mobile ? '32px 0 64px' : '56px 0 96px', minHeight: '60vh' }}>
        <div className="shell" style={{ maxWidth: 760 }}>{children}</div>
      </main>
      <Footer />
      {authOpen && <AuthModal onClose={() => setAuthOpen(false)} />}
      <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} />
      <FavoritesDrawer open={favsOpen} onClose={() => setFavsOpen(false)} />
    </>
  )

  if (error && !order) {
    return page(
      <div>
        <h1 className="serif" style={{ fontSize: 36, fontWeight: 400 }}>{t('Encomenda não encontrada')}</h1>
        <p style={{ color: 'var(--ink-soft)' }}>{t(error)}</p>
        <Link to="/" className="btn btn-solid" style={{ marginTop: 16 }}>{t('Voltar ao início')}</Link>
      </div>,
    )
  }
  if (!order) return page(<p style={{ color: 'var(--ink-mute)' }}>{t('A carregar…')}</p>)

  const ins = order.instructions
  const card = { background: 'var(--paper)', borderRadius: 8, padding: mobile ? 20 : 28, boxShadow: '0 2px 12px rgba(43,39,34,0.07)', marginBottom: 20 }
  const kicker = { fontSize: 10, letterSpacing: '0.22em', textTransform: 'uppercase' as const, color: 'var(--ink-mute)', marginBottom: 12 }
  const first = order.customer_name.split(' ')[0]
  const paid = order.payment_status === 'paid'
  const manual = order.payment_method === 'mbway' || order.payment_method === 'transfer'
  const claimed = !!order.payment_claimed_at
  const needsLogo = (paid || order.payment_status === 'pending')
    && order.items.some(item => KEYCHAIN_PACK_IMAGES.some(image => item.img?.endsWith(image)))
  const logoUrl = new URL(businessContact(''))
  logoUrl.searchParams.set('text', `${t('Olá! Vou enviar o logótipo da encomenda')} #${order.order_number}.`)

  return page(
    <div>
      <div className="kicker">{t('Encomenda')} #{order.order_number}</div>
      <h1 className="serif" style={{ fontSize: mobile ? 34 : 46, fontWeight: 400, margin: '14px 0 10px' }}>
        {paid ? `${t('Obrigado')}, ${first}!` : order.payment_status === 'cancelled' ? t('Encomenda cancelada') : order.payment_status === 'refunded' ? t('Encomenda reembolsada') : `${t('Encomenda recebida')}, ${first}`}
      </h1>
      <p style={{ color: 'var(--ink-soft)', fontSize: 16, lineHeight: 1.7, margin: '0 0 32px' }}>
        {paid
          ? t('Pagamento confirmado. A sua peça segue para produção no nosso atelier — avisamos por e-mail a cada passo.')
          : order.payment_status === 'cancelled'
            ? t('Esta encomenda foi cancelada. Se tiver dúvidas, fale connosco.')
            : order.payment_status === 'refunded'
              ? t('Fizemos o reembolso desta encomenda. Se tiver dúvidas, fale connosco.')
            : returnedFromStripe && order.payment_method === 'stripe'
              ? t('A confirmar o pagamento com o Stripe…')
              : manual && claimed
                ? t('Obrigado! Recebemos o seu aviso de pagamento. Assim que o confirmarmos, avisamos por e-mail e a encomenda segue para produção.')
                : t('Falta só o pagamento. Enviámos também estes dados para o seu e-mail.')}
      </p>

      {needsLogo && (
        <div style={card}>
          <div style={kicker}>{t('Logótipo da encomenda')}</div>
          <p style={{ color: 'var(--ink-soft)', marginTop: 0 }}>{t('Ao abrir o WhatsApp, anexe o ficheiro do seu logótipo à conversa.')}</p>
          <a href={logoUrl.toString()} className="btn-ghost" target="_blank" rel="noopener noreferrer">
            {t('Enviar logótipo pelo WhatsApp')}
          </a>
        </div>
      )}

      {!paid && ins && 'phone' in ins && (
        <div style={card}>
          <div style={kicker}>{t('Pagar por MB WAY')}</div>
          <CopyRow k="Enviar para" v={ins.phone} copy={ins.phone.replace(/\s/g, '')} />
          <CopyRow k="Valor" v={euro(ins.amount)} copy={ins.amount.toFixed(2).replace('.', ',')} />
          <CopyRow k="Mensagem" v={ins.reference} copy={ins.reference} />
          <p style={{ fontSize: 12, color: 'var(--ink-mute)', marginTop: 14, lineHeight: 1.6 }}>
            {t('Na app MB WAY escolha "Enviar dinheiro" e indique o número da encomenda na mensagem. Confirmamos manualmente e avisamos por e-mail.')}
          </p>
        </div>
      )}

      {!paid && ins && 'iban' in ins && (
        <div style={card}>
          <div style={kicker}>{t('Pagar por transferência')}</div>
          <CopyRow k="IBAN" v={ins.iban} copy={ins.iban.replace(/\s/g, '')} />
          <CopyRow k="Titular" v={ins.holder} />
          <CopyRow k="Valor" v={euro(ins.amount)} copy={ins.amount.toFixed(2).replace('.', ',')} />
          <CopyRow k="Descritivo" v={ins.reference} copy={ins.reference} />
          <p style={{ fontSize: 12, color: 'var(--ink-mute)', marginTop: 14, lineHeight: 1.6 }}>
            {t('Indique o número da encomenda no descritivo. Confirmamos manualmente e avisamos por e-mail.')}
          </p>
        </div>
      )}

      {!paid && manual && ins && order.payment_status === 'pending' && (
        <div style={{ ...card, display: 'flex', flexDirection: 'column', gap: 10, alignItems: mobile ? 'stretch' : 'flex-start' }}>
          {claimed ? (
            <div style={{ fontSize: 14, color: 'var(--ink-soft)', lineHeight: 1.6 }}>
              <span style={{ color: 'rgb(50,140,70)' }}>✓ </span>
              {t('Aviso de pagamento enviado. Estamos a confirmar — receberá um e-mail quando estiver confirmado.')}
            </div>
          ) : (
            <>
              <div style={{ fontSize: 13, color: 'var(--ink-soft)', lineHeight: 1.6 }}>
                {t('Depois de pagar, avise-nos aqui para confirmarmos mais depressa.')}
              </div>
              <button onClick={claim} disabled={claiming} className="btn btn-solid" style={{ borderRadius: 999, padding: '14px 24px', justifyContent: 'center', opacity: claiming ? 0.6 : 1 }}>
                {claiming ? t('A enviar…') : t(order.payment_method === 'mbway' ? 'Já fiz o MB WAY' : 'Já fiz a transferência')} {!claiming && <span className="arr">→</span>}
              </button>
              {claimError && <div role="alert" style={{ fontSize: 12, color: 'var(--terracotta)' }}>{t(claimError)}</div>}
            </>
          )}
        </div>
      )}

      {!paid && canPay && (
        <div style={card}>
          <div style={kicker}>{t('Pagar com cartão')}</div>
          <button onClick={pay} disabled={paying} className="btn btn-solid" style={{ borderRadius: 999, padding: '14px 24px' }}>
            {paying ? t('A abrir…') : `${t('Pagar')} ${euro(order.total)}`} <span className="arr">→</span>
          </button>
          {error && <div style={{ fontSize: 12, color: 'var(--terracotta)', marginTop: 10 }}>{t(error)}</div>}
        </div>
      )}

      <div style={card}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, gap: 12, flexWrap: 'wrap' }}>
          <div style={{ ...kicker, marginBottom: 0 }}>{t('Resumo')}</div>
          <span style={{ fontSize: 10, letterSpacing: '0.16em', textTransform: 'uppercase', padding: '4px 10px', borderRadius: 999, background: paid ? 'rgba(60,160,80,0.12)' : 'rgba(201,130,110,0.12)', color: paid ? 'rgb(50,140,70)' : 'var(--terracotta)' }}>
            {t(paid ? 'Pago' : order.payment_status === 'cancelled' ? 'Cancelado' : order.payment_status === 'refunded' ? 'Reembolsado' : manual && claimed ? 'A confirmar pagamento' : 'Por pagar')} · {t(STATUS_LABEL[order.payment_status === 'pending' && claimed ? 'received' : order.status] ?? order.status)}
          </span>
        </div>
        {order.items.map((i, idx) => (
          <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: '9px 0', borderBottom: '1px solid var(--rule)', fontSize: 14 }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
              {i.img && <img src={i.img} alt="" style={{ width: 48, height: 48, objectFit: 'cover', borderRadius: 4, background: 'var(--linen)', flexShrink: 0 }} />}
              <span>{i.qty}× {t(i.name)}{i.note && <span style={{ display: 'block', fontSize: 12, color: 'var(--ink-mute)', marginTop: 2 }}>{i.note}</span>}</span>
            </span>
            <span style={{ color: 'var(--ink-soft)', flexShrink: 0 }}>{euro(i.unitPrice * i.qty)}</span>
          </div>
        ))}
        <div style={{ fontSize: 14, marginTop: 10, color: 'var(--ink-mute)' }}>
          {order.discount > 0 && <div style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0' }}><span>{t('Descontos')}</span><span>−{euro(order.discount)}</span></div>}
          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0' }}><span>{t('Portes')}</span><span>{order.shipping > 0 ? euro(order.shipping) : t('Grátis')}</span></div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', borderTop: '1px solid var(--rule)', marginTop: 10, paddingTop: 12 }}>
          <span style={{ fontSize: 12, letterSpacing: '0.18em', textTransform: 'uppercase', color: 'var(--ink-soft)' }}>{t('Total')}</span>
          <span className="serif" style={{ fontSize: 28 }}>{euro(order.total)}</span>
        </div>
        {order.shipping_address && (
          <div style={{ fontSize: 13, color: 'var(--ink-soft)', marginTop: 18, lineHeight: 1.6 }}>
            <div style={kicker}>{t('Envio para')}</div>
            {order.shipping_address.name}<br />
            {order.shipping_address.address_line}<br />
            {order.shipping_address.postal_code} {order.shipping_address.city}
          </div>
        )}
      </div>

      <p style={{ fontSize: 13, color: 'var(--ink-mute)', lineHeight: 1.7 }}>
        {t('Guarde este link para acompanhar a encomenda. Dúvidas?')}{' '}
        <a href="https://wa.me/351928419522" target="_blank" rel="noreferrer" style={{ color: 'var(--terracotta)' }}>{t('Fale connosco pelo WhatsApp')}</a>.
      </p>
    </div>,
  )
}
