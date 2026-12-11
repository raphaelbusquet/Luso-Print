import { isKeychainPackVariant } from '../data/empresas'
import { translate as t } from '../i18n/translate'
import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Announce } from '../components/layout/Announce'
import { Nav } from '../components/layout/Nav'
import { Footer } from '../components/layout/Footer'
import { AuthModal } from '../components/ui/AuthModal'
import { CouponInput } from '../components/ui/CouponInput'
import { CartDrawer } from '../components/ui/CartDrawer'
import { FavoritesDrawer } from '../components/ui/FavoritesDrawer'
import { useCart } from '../context/CartContext'
import { useIsMobile } from '../hooks/useIsMobile'
import { supabase } from '../lib/supabase'
import {
  useCheckoutConfig, quoteCheckout, createOrder, CheckoutError, euro,
  type CheckoutCustomer, type PaymentMethod, type Quote,
} from '../lib/checkout'
import { isValidEmail, isValidNif, isValidPhone, isValidPostalCode, normalizePostalCode } from '../lib/validation'

const CONTACT_KEY = 'lp_checkout_contact'
const WHATSAPP = 'https://wa.me/351928419522'

const emptyCustomer: CheckoutCustomer = {
  name: '', email: '', phone: '', nif: '', address_line: '', postal_code: '', city: '', country: 'Portugal',
}

const METHOD_INFO: Record<PaymentMethod, { label: string; hint: string }> = {
  stripe: { label: 'Cartão', hint: 'Pagamento seguro pelo Stripe. Visa, Mastercard e outros.' },
  mbway: { label: 'MB WAY', hint: 'Enviamos o número e o valor; produzimos assim que o pagamento chegar.' },
  transfer: { label: 'Transferência bancária', hint: 'Enviamos o IBAN; produzimos assim que o pagamento chegar.' },
}

type Errors = Partial<Record<keyof CheckoutCustomer | 'terms', string>>

const POSTAL_HINT: Record<string, { placeholder: string; error: string }> = {
  Portugal: { placeholder: '0000-000', error: 'Formato 0000-000.' },
  Espanha: { placeholder: '00000', error: 'Formato 00000.' },
}
const postalHint = (country: string) => POSTAL_HINT[country] ?? { placeholder: '', error: 'Código postal inválido.' }

// Só o país e o início do código postal mudam os portes (ilhas, Canárias…).
const destinationKey = (c: CheckoutCustomer) =>
  c.country === 'Portugal' || c.country === 'Espanha' ? `${c.country}:${c.postal_code.replace(/\D/g, '').slice(0, 2)}` : c.country

function validate(c: CheckoutCustomer, terms: boolean): Errors {
  const e: Errors = {}
  if (!c.name.trim()) e.name = 'Indique o nome.'
  if (!isValidEmail(c.email)) e.email = 'E-mail inválido.'
  if (!isValidPhone(c.phone)) e.phone = 'Telefone inválido.'
  if (c.nif.trim() && !isValidNif(c.nif, c.country)) e.nif = 'NIF inválido.'
  if (!c.address_line.trim()) e.address_line = 'Indique a morada.'
  if (!isValidPostalCode(c.postal_code, c.country)) e.postal_code = postalHint(c.country).error
  if (!c.city.trim()) e.city = 'Indique a localidade.'
  if (!terms) e.terms = 'É preciso aceitar os termos.'
  return e
}

const input: CSSProperties = {
  width: '100%', padding: '12px 14px', border: '1px solid var(--rule)', borderRadius: 4,
  background: 'var(--paper)', color: 'var(--ink)', fontFamily: 'inherit', fontSize: 15,
  outline: 'none', boxSizing: 'border-box',
}
const label: CSSProperties = {
  display: 'block', fontSize: 10, letterSpacing: '0.22em', textTransform: 'uppercase',
  color: 'var(--ink-mute)', marginBottom: 6,
}
const section: CSSProperties = { marginBottom: 36 }
const sectionTitle: CSSProperties = { fontSize: 22, fontWeight: 400, margin: '0 0 18px' }

function Field({ id, title, error, children, span = false }: { id: string; title: string; error?: string; children: ReactNode; span?: boolean }) {
  return (
    <div style={{ gridColumn: span ? '1 / -1' : undefined }}>
      <label htmlFor={id} style={label}>{t(title)}</label>
      {children}
      {error && <div role="alert" style={{ fontSize: 12, color: 'var(--terracotta)', marginTop: 5 }}>{t(error)}</div>}
    </div>
  )
}

export function CheckoutPage() {
  const mobile = useIsMobile()
  const navigate = useNavigate()
  const { items, count, couponCode, automaticCoupon, removeCoupon, clearCart } = useCart()
  const config = useCheckoutConfig()
  const [authOpen, setAuthOpen] = useState(false)
  const [cartOpen, setCartOpen] = useState(false)
  const [favsOpen, setFavsOpen] = useState(false)

  const [customer, setCustomer] = useState<CheckoutCustomer>(() => {
    try { return { ...emptyCustomer, ...JSON.parse(localStorage.getItem(CONTACT_KEY) ?? '{}') } }
    catch { return emptyCustomer }
  })
  const [method, setMethod] = useState<PaymentMethod | null>(null)
  const [notes, setNotes] = useState('')
  const [optIn, setOptIn] = useState(false)
  const [terms, setTerms] = useState(false)
  const [errors, setErrors] = useState<Errors>({})
  const [quote, setQuote] = useState<Quote | null>(null)
  const [allowedMethods, setAllowedMethods] = useState<PaymentMethod[] | null>(null)
  const [quoteError, setQuoteError] = useState('')
  const [couponInvalid, setCouponInvalid] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')

  // Pré-preenche nome/e-mail da conta, se houver sessão.
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      const u = data.user
      if (!u) return
      setCustomer(c => ({
        ...c,
        email: c.email || u.email || '',
        name: c.name || (u.user_metadata?.full_name as string | undefined) || '',
      }))
    })
  }, [])

  // País guardado que deixou de estar na lista → volta a Portugal.
  useEffect(() => {
    if (config?.countries.length && !config.countries.some(c => c.name === customer.country)) {
      setCustomer(c => ({ ...c, country: 'Portugal' }))
    }
  }, [config]) // eslint-disable-line react-hooks/exhaustive-deps

  const methods = allowedMethods ?? config?.methods ?? []
  useEffect(() => {
    if (methods.length && (!method || !methods.includes(method))) setMethod(methods[0])
  }, [methods.join(), method]) // eslint-disable-line react-hooks/exhaustive-deps

  const itemsKey = useMemo(() => JSON.stringify(items.map(i => [i.productId, i.name, i.price, i.qty, i.note])), [items])
  const destKey = destinationKey(customer)
  useEffect(() => {
    if (!config?.enabled || items.length === 0) return
    let alive = true
    setQuoteError('')
    const timer = setTimeout(() => {
      quoteCheckout(items, couponCode, { country: customer.country, postal_code: customer.postal_code })
        .then(r => {
          if (!alive) return
          setQuote(r.quote)
          setAllowedMethods(r.methods)
          setCouponInvalid(!!r.coupon && !r.coupon.valid)
        })
        .catch((e: Error) => { if (alive) setQuoteError(e.message) })
    }, quote ? 350 : 0)
    return () => { alive = false; clearTimeout(timer) }
  }, [config?.enabled, itemsKey, couponCode, destKey]) // eslint-disable-line react-hooks/exhaustive-deps

  const customs = quote?.customs ?? config?.countries.find(c => c.name === customer.country)?.customs ?? false

  const set = (k: keyof CheckoutCustomer) => (e: { target: { value: string } }) => {
    setCustomer(c => ({ ...c, [k]: e.target.value }))
    setErrors(er => ({ ...er, [k]: undefined }))
  }

  const submit = async () => {
    const errs = validate(customer, terms)
    setErrors(errs)
    if (Object.keys(errs).length || !method) {
      document.querySelector('[role="alert"]')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }
    setSubmitting(true)
    setSubmitError('')
    const clean = { ...customer, postal_code: normalizePostalCode(customer.postal_code, customer.country) }
    try {
      try { localStorage.setItem(CONTACT_KEY, JSON.stringify({ ...clean, nif: clean.nif })) } catch { /* sem storage */ }
      const r = await createOrder({
        items, coupon: couponCode, customer: clean, payment_method: method,
        notes, marketing_opt_in: optIn, accept_terms: terms,
      })
      clearCart()
      if (!automaticCoupon) removeCoupon()
      if (r.redirect) window.location.href = r.redirect
      else navigate(`/encomenda/${r.token}`)
    } catch (e) {
      if (e instanceof CheckoutError && e.code === 'coupon') removeCoupon()
      setSubmitError(e instanceof Error ? e.message : 'Erro inesperado.')
      setSubmitting(false)
    }
  }

  const shell = (children: ReactNode) => (
    <>
      <Announce />
      <Nav onOpenAuth={() => setAuthOpen(true)} onOpenCart={() => setCartOpen(true)} onOpenFavorites={() => setFavsOpen(true)} cartCount={count} />
      <main style={{ background: 'var(--linen)', padding: mobile ? '32px 0 64px' : '56px 0 96px', minHeight: '60vh' }}>
        <div className="shell" style={{ maxWidth: 1080 }}>
          <Link to="/loja" className="kicker">{t('← Continuar a comprar')}</Link>
          <h1 className="serif" style={{ fontSize: mobile ? 36 : 48, fontWeight: 400, margin: '20px 0 32px' }}>{t('Finalizar encomenda')}</h1>
          {children}
        </div>
      </main>
      <Footer />
      {authOpen && <AuthModal onClose={() => setAuthOpen(false)} />}
      <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} />
      <FavoritesDrawer open={favsOpen} onClose={() => setFavsOpen(false)} />
    </>
  )

  if (!config) return shell(<p style={{ color: 'var(--ink-mute)' }}>{t('A carregar…')}</p>)

  if (!config.enabled) {
    return shell(
      <p style={{ color: 'var(--ink-soft)', fontSize: 16, lineHeight: 1.7 }}>
        {t(items.some(item => isKeychainPackVariant(item.productId))
          ? 'O pagamento online está temporariamente indisponível.'
          : 'O pagamento online ainda não está disponível. Pode encomendar pelo WhatsApp a partir do cesto.')}
      </p>,
    )
  }

  if (items.length === 0) {
    return shell(
      <div>
        <p style={{ color: 'var(--ink-soft)', fontSize: 16 }}>{t('O cesto está vazio.')}</p>
        <Link to="/loja" className="btn btn-solid" style={{ marginTop: 16 }}>{t('Ver a loja')}</Link>
      </div>,
    )
  }

  const total = quote?.total
  const payLabel = method === 'stripe'
    ? `${t('Pagar')} ${total != null ? euro(total) : ''}`
    : `${t('Confirmar encomenda')}${total != null ? ` · ${euro(total)}` : ''}`

  const summary = (
    <aside style={{
      background: 'var(--paper)', borderRadius: 8, padding: mobile ? 20 : 28,
      boxShadow: '0 2px 12px rgba(43,39,34,0.07)', position: mobile ? 'static' : 'sticky', top: 24,
    }}>
      <div style={{ ...label, marginBottom: 14 }}>{t('Resumo')}</div>
      {(quote?.lines ?? items.map(i => ({ ...i, unitPrice: i.price, lineTotal: i.price * i.qty }))).map((l, idx) => (
        <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '8px 0', borderBottom: '1px solid var(--rule)', fontSize: 13 }}>
          <span style={{ color: 'var(--ink)' }}>
            {l.qty}× {t(l.name)}
            {l.note && <span style={{ display: 'block', fontSize: 11, color: 'var(--ink-mute)', marginTop: 2 }}>{l.note}</span>}
          </span>
          <span style={{ color: 'var(--ink-soft)', flexShrink: 0 }}>{euro(l.lineTotal)}</span>
        </div>
      ))}
      <div style={{ marginTop: 16 }}>
        <CouponInput />
      </div>
      {quote && (
        <div style={{ fontSize: 13, marginTop: 12 }}>
          {quote.promoSavings > 0 && <Row k={t('Promoção')} v={`−${euro(quote.promoSavings)}`} color="var(--terracotta)" />}
          {quote.couponDiscount > 0 && <Row k={`${t('Cupão')} ${couponCode ?? ''}`} v={`−${euro(quote.couponDiscount)}`} color="var(--olive)" />}
          <Row k={t('Portes')} v={quote.shippingPending ? t('A combinar') : quote.shipping > 0 ? euro(quote.shipping) : t('Grátis')} />
          {!quote.shippingPending && quote.shippingZone && (
            <div style={{ fontSize: 11, color: 'var(--ink-mute)', margin: '2px 0 6px', lineHeight: 1.5 }}>
              {t('CTT, entrega ao domicílio')} · {t(customer.country === 'Portugal' || customer.country === 'Espanha' ? quote.shippingZone : customer.country)} · {quote.weightKg.toLocaleString('pt-PT', { maximumFractionDigits: 1 })} kg
              {quote.shipping > 0 && customer.country === 'Portugal' && config.freeOver != null && quote.shippingZone === 'Portugal Continental' && (
                <span style={{ display: 'block' }}>{t('Envio grátis em Portugal Continental acima de')} {euro(config.freeOver)}</span>
              )}
            </div>
          )}
          {quote.shippingPending && (
            <div style={{ fontSize: 11, color: 'var(--terracotta)', margin: '2px 0 6px', lineHeight: 1.5 }}>
              {t('Não conseguimos calcular os portes para este destino ou peso.')}{' '}
              <a href={WHATSAPP} target="_blank" rel="noreferrer" style={{ color: 'var(--terracotta)' }}>{t('Fale connosco pelo WhatsApp')}</a>.
            </div>
          )}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', borderTop: '1px solid var(--rule)', marginTop: 10, paddingTop: 12 }}>
            <span style={{ fontSize: 12, letterSpacing: '0.18em', textTransform: 'uppercase', color: 'var(--ink-soft)' }}>{t('Total')}</span>
            <span className="serif" style={{ fontSize: 30 }}>{euro(quote.total)}</span>
          </div>
        </div>
      )}
      {!quote && !quoteError && <div style={{ fontSize: 12, color: 'var(--ink-mute)', marginTop: 12 }}>{t('A calcular…')}</div>}
      {quoteError && <div style={{ fontSize: 12, color: 'var(--terracotta)', marginTop: 12 }}>{t(quoteError)}</div>}
      {couponInvalid && <div style={{ fontSize: 12, color: 'var(--terracotta)', marginTop: 8 }}>{t('O cupão já não é válido e não foi aplicado.')}</div>}
    </aside>
  )

  return shell(
    <div style={{ display: 'grid', gridTemplateColumns: mobile ? '1fr' : 'minmax(0, 3fr) minmax(0, 2fr)', gap: mobile ? 32 : 48, alignItems: 'start' }}>
      {mobile && summary}
      <div>
        <div style={section}>
          <h2 className="serif" style={sectionTitle}>{t('Os seus dados')}</h2>
          <div style={{ display: 'grid', gridTemplateColumns: mobile ? '1fr' : '1fr 1fr', gap: 14 }}>
            <Field id="co-name" title="Nome *" error={errors.name} span>
              <input id="co-name" style={input} value={customer.name} onChange={set('name')} autoComplete="name" />
            </Field>
            <Field id="co-email" title="E-mail *" error={errors.email}>
              <input id="co-email" style={input} type="email" value={customer.email} onChange={set('email')} autoComplete="email" />
            </Field>
            <Field id="co-phone" title="Telemóvel *" error={errors.phone}>
              <input id="co-phone" style={input} type="tel" value={customer.phone} onChange={set('phone')} autoComplete="tel" placeholder="+351 9xx xxx xxx" />
            </Field>
            <Field id="co-nif" title="NIF (opcional, para fatura)" error={errors.nif} span>
              <input id="co-nif" style={input} value={customer.nif} onChange={set('nif')} inputMode="numeric" maxLength={11} />
            </Field>
          </div>
        </div>

        <div style={section}>
          <h2 className="serif" style={sectionTitle}>{t('Morada de envio')}</h2>
          <div style={{ display: 'grid', gridTemplateColumns: mobile ? '1fr' : '1fr 1fr', gap: 14 }}>
            <Field id="co-address" title="Morada *" error={errors.address_line} span>
              <input id="co-address" style={input} value={customer.address_line} onChange={set('address_line')} autoComplete="street-address" placeholder={t('Rua, número, andar')} />
            </Field>
            <Field id="co-country" title="País *" error={errors.country} span>
              <select id="co-country" style={{ ...input, appearance: 'auto' }} value={customer.country} onChange={set('country')} autoComplete="country-name">
                {(config.countries.length ? config.countries : [{ name: 'Portugal', customs: false }]).map(c => (
                  <option key={c.name} value={c.name}>{t(c.name)}</option>
                ))}
              </select>
            </Field>
            <Field id="co-postal" title="Código postal *" error={errors.postal_code}>
              <input id="co-postal" style={input} value={customer.postal_code} onChange={set('postal_code')} autoComplete="postal-code" placeholder={postalHint(customer.country).placeholder} />
            </Field>
            <Field id="co-city" title="Localidade *" error={errors.city}>
              <input id="co-city" style={input} value={customer.city} onChange={set('city')} autoComplete="address-level2" />
            </Field>
          </div>
          <p style={{ fontSize: 12, color: 'var(--ink-mute)', marginTop: 12, lineHeight: 1.6 }}>
            {t('Enviamos por CTT, com entrega ao domicílio. Os portes dependem do peso e do destino.')}
          </p>
          {customs && (
            <p style={{ fontSize: 12, color: 'var(--ink-soft)', marginTop: 8, lineHeight: 1.6, padding: '10px 12px', background: 'var(--paper)', borderRadius: 4, border: '1px solid var(--rule)' }}>
              {t('Envio para fora da União Europeia: pode haver taxas alfandegárias e impostos de importação no destino, pagos por quem recebe.')}
            </p>
          )}
        </div>

        <div style={section}>
          <h2 className="serif" style={sectionTitle}>{t('Pagamento')}</h2>
          <div role="radiogroup" aria-label={t('Método de pagamento')} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {methods.map(m => (
              <label key={m} style={{
                display: 'flex', gap: 12, alignItems: 'flex-start', padding: '14px 16px', borderRadius: 6, cursor: 'pointer',
                border: `1px solid ${method === m ? 'var(--ink)' : 'var(--rule)'}`, background: method === m ? 'var(--paper)' : 'transparent',
              }}>
                <input type="radio" name="payment" checked={method === m} onChange={() => setMethod(m)} style={{ marginTop: 3 }} />
                <span>
                  <span style={{ display: 'block', fontSize: 15, color: 'var(--ink)' }}>{t(METHOD_INFO[m].label)}</span>
                  <span style={{ display: 'block', fontSize: 12, color: 'var(--ink-mute)', marginTop: 3, lineHeight: 1.5 }}>{t(METHOD_INFO[m].hint)}</span>
                </span>
              </label>
            ))}
          </div>
        </div>

        <div style={section}>
          <Field id="co-notes" title="Observações (opcional)">
            <textarea id="co-notes" style={{ ...input, minHeight: 80, resize: 'vertical' }} value={notes} onChange={e => setNotes(e.target.value)} maxLength={1000} placeholder={t('Datas, detalhes da personalização…')} />
          </Field>
        </div>

        <div style={{ ...section, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start', fontSize: 13, color: 'var(--ink-soft)', lineHeight: 1.5, cursor: 'pointer' }}>
            <input type="checkbox" checked={terms} onChange={e => { setTerms(e.target.checked); setErrors(er => ({ ...er, terms: undefined })) }} style={{ marginTop: 3 }} />
            <span>{t('Li e aceito os')} <Link to="/termos" target="_blank" style={{ color: 'var(--terracotta)' }}>{t('termos e a política de privacidade')}</Link>. *</span>
          </label>
          {errors.terms && <div role="alert" style={{ fontSize: 12, color: 'var(--terracotta)' }}>{t(errors.terms)}</div>}
          <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start', fontSize: 13, color: 'var(--ink-soft)', lineHeight: 1.5, cursor: 'pointer' }}>
            <input type="checkbox" checked={optIn} onChange={e => setOptIn(e.target.checked)} style={{ marginTop: 3 }} />
            <span>{t('Quero receber novidades e promoções da Lusoprint por e-mail. Pode cancelar a qualquer momento.')}</span>
          </label>
        </div>

        {submitError && <div role="alert" style={{ fontSize: 14, color: 'var(--terracotta)', marginBottom: 16 }}>{t(submitError)}</div>}

        <button
          onClick={submit}
          disabled={submitting || !quote || quote.shippingPending}
          className="btn btn-solid"
          style={{ width: '100%', justifyContent: 'center', borderRadius: 999, padding: '16px 20px', opacity: submitting || !quote || quote.shippingPending ? 0.6 : 1 }}
        >
          {submitting ? t('A enviar…') : payLabel} {!submitting && <span className="arr">→</span>}
        </button>
        {method === 'stripe' && (
          <p style={{ fontSize: 11, color: 'var(--ink-mute)', textAlign: 'center', marginTop: 10 }}>
            {t('Vai ser redirecionado para a página segura do Stripe.')}
          </p>
        )}
      </div>
      {!mobile && summary}
    </div>,
  )
}

function Row({ k, v, color }: { k: string; v: string; color?: string }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', color: color ?? 'var(--ink-mute)' }}>
      <span>{k}</span><span>{v}</span>
    </div>
  )
}
