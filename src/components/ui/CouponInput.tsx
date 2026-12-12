import { useState } from 'react'
import { useCart } from '../../context/CartContext'
import { translate as t } from '../../i18n/translate'

  const couponMsg: Record<string, string> = {
    invalid: 'Cupão inválido.',
    used: 'Este cupão já foi utilizado.',
    error: 'Erro ao verificar. Tente novamente.',
  }

export function CouponInput() {
  const { couponCode, automaticCoupon, discount, applyCoupon, removeCoupon } = useCart()
  const [couponInput, setCouponInput] = useState('')
  const [couponState, setCouponState] = useState<'idle' | 'loading' | 'valid' | 'invalid' | 'used' | 'error'>('idle')

  const handleApplyCoupon = async () => {
    if (!couponInput.trim() || couponState === 'loading') return
    setCouponState('loading')
    const result = await applyCoupon(couponInput)
    setCouponState(result)
    if (result === 'valid') setCouponInput('')
  }

  const handleRemoveCoupon = () => {
    removeCoupon()
    setCouponState('idle')
    setCouponInput('')
  }

  if (discount === 0 && automaticCoupon) return null

  return (
    <div style={{ marginBottom: 20 }}>
      <div style={{ fontSize: 10, letterSpacing: '0.28em', textTransform: 'uppercase', color: 'var(--ink-mute)', marginBottom: 10 }}>{t("Cupão")}</div>
      {t(couponCode ? (
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          background: 'rgba(107,128,90,0.1)', border: '1px solid var(--sage)',
          borderRadius: 4, padding: '10px 14px',
        }}>
          <div>
            <span style={{ fontSize: 12, letterSpacing: '0.1em', fontFamily: 'monospace', color: 'var(--ink)', fontWeight: 600 }}>
              {t(couponCode)}
            </span>
            <span style={{ marginLeft: 10, fontSize: 11, color: 'var(--olive)' }}>{Math.round(discount * 100)}% {t("de desconto")}</span>
          </div>
          {automaticCoupon ? (
            <small style={{ color: 'var(--olive)', textAlign: 'right' }}>{t('Aplicado automaticamente')}</small>
          ) : (
            <button
              type="button" onClick={handleRemoveCoupon}
              style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 11, color: 'var(--ink-mute)', fontFamily: 'inherit' }}
            >{t("Remover")}</button>
          )}
        </div>
      ) : (
        <div style={{ display: 'flex', gap: 8 }}>
          <input
            value={couponInput}
            onChange={e => { setCouponInput(e.target.value.toUpperCase()); setCouponState('idle') }}
            onKeyDown={event => {
                if (event.key === 'Enter') { event.preventDefault(); void handleApplyCoupon() }
              }}
            aria-label={t("Cupão")}
              placeholder={t("Código do cupão")}
              autoComplete="off"
            style={{
              flex: 1, padding: '10px 12px',
              border: `1px solid ${couponState === 'invalid' || couponState === 'used' ? 'var(--terracotta)' : 'var(--rule)'}`,
              borderRadius: 4, background: 'transparent',
              fontFamily: 'monospace', fontSize: 13, letterSpacing: '0.06em',
              color: 'var(--ink)', outline: 'none',
            }}
          />
          <button
            type="button" onClick={handleApplyCoupon}
            disabled={couponState === 'loading' || !couponInput.trim()}
            style={{
              padding: '10px 16px', background: 'var(--ink)', color: '#fff',
              border: 'none', borderRadius: 4, cursor: 'pointer',
              fontSize: 11, letterSpacing: '0.18em', textTransform: 'uppercase',
              fontFamily: 'inherit', opacity: !couponInput.trim() ? 0.4 : 1,
              transition: 'opacity 150ms',
            }}
          >
            {t(couponState === 'loading' ? '…' : 'Aplicar')}
          </button>
        </div>
      ))}
      {t(couponMsg[couponState] && (
        <div role="status" style={{ marginTop: 6, fontSize: 12, color: 'var(--terracotta)' }}>
          {t(couponMsg[couponState])}
        </div>
      ))}
    </div>
  )
}
