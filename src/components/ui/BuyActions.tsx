import { translate as t } from '../../i18n/translate'
import { useState } from 'react'
import { Link } from 'react-router-dom'

const WHATSAPP = '351928419522'
const EMAIL = 'lusoprint3d@gmail.com'

// Compra pelo cesto (principal) + pedir informações por WhatsApp ou e-mail (segunda opção).
export function BuyActions({ ready, notReadyHint, total, onAdd, onContinue, infoMessage, infoSubject, showContact = true }: {
  ready: boolean
  notReadyHint?: string
  total: number
  onAdd: () => void
  onContinue?: () => void
  infoMessage?: string
  infoSubject?: string
  showContact?: boolean
}) {
  const [added, setAdded] = useState(false)
  const money = `€${total.toFixed(2).replace('.', ',')}`
  const whatsapp = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(infoMessage ?? '')}`
  const email = `mailto:${EMAIL}?subject=${encodeURIComponent(infoSubject ?? '')}&body=${encodeURIComponent(infoMessage ?? '')}`

  return (
    <div style={{ marginTop: 8 }}>
      {added ? (
        <div aria-live="polite">
          <p style={{ fontSize: 14, color: 'rgb(40,120,60)', margin: '0 0 12px' }}>✓ {t('Adicionado ao cesto.')}</p>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <Link to="/checkout" className="btn btn-solid" style={{ borderRadius: 999 }}>{t('Finalizar encomenda')} <span className="arr">→</span></Link>
            <button type="button" onClick={() => { setAdded(false); onContinue?.() }} className="btn-ghost" style={{ background: 'transparent', cursor: 'pointer', fontFamily: 'inherit' }}>
              {t('Continuar a comprar')}
            </button>
          </div>
        </div>
      ) : (
        <>
          {!ready && notReadyHint && <p style={{ fontSize: 12, color: 'var(--ink-soft)', margin: '0 0 10px' }}>{t(notReadyHint)}</p>}
          <button
            type="button"
            disabled={!ready}
            onClick={() => { onAdd(); setAdded(true) }}
            className="btn btn-solid"
            style={{ borderRadius: 999, opacity: ready ? 1 : 0.5, cursor: ready ? 'pointer' : 'default', justifyContent: 'center' }}
          >
            {t('Adicionar ao cesto')} · {money}
          </button>
        </>
      )}
      {showContact && <p style={{ fontSize: 12, color: 'var(--ink-mute)', marginTop: 18, lineHeight: 1.6 }}>
        {t('Prefere falar connosco antes de encomendar?')}{' '}
        <a href={whatsapp} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--terracotta)' }}>{t('Pedir informações por WhatsApp')}</a>
        {' · '}
        <a href={email} style={{ color: 'var(--terracotta)' }}>{t('por e-mail')}</a>
      </p>}
    </div>
  )
}
