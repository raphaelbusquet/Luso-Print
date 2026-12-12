import { useId, useState } from 'react'
import { KEYCHAIN_PACKS, KEYCHAIN_STANDARD_UNIT_CENTS, keychainNfcDiscountPercent, keychainPackVariant, type KeychainPack } from '../../data/empresas'
import { translate as t } from '../../i18n/translate'
import { formatPrice } from '../../lib/formatPrice'
import { useCart } from '../../context/CartContext'
import { BuyActions } from './BuyActions'

export function KeychainPackOptions({ product, onDone }: { product: { id: string; title: string; image: string }; onDone: () => void }) {
  const group = useId()
  const [pack, setPack] = useState<KeychainPack>(KEYCHAIN_PACKS[0])
  const [withNfc, setWithNfc] = useState(false)
  const [withPackaging, setWithPackaging] = useState(false)
  const { packagingPrice } = pack
  const nfcDiscount = keychainNfcDiscountPercent(product.id)
  const { price: nfcPrice } = keychainPackVariant(product.id, pack, true, false)
  const minimumPack = KEYCHAIN_PACKS[0]
  const minimumStandardPrice = keychainPackVariant(product.id, minimumPack, false, false).price
  const minimumNfcPrice = keychainPackVariant(product.id, minimumPack, true, false).price
  const startingWithNfc = minimumNfcPrice < minimumStandardPrice
  const { price: standardPrice } = keychainPackVariant(product.id, pack, false, false)
  const { addItem } = useCart()
  const variant = keychainPackVariant(product.id, pack, withNfc, withPackaging)
  const addPack = () => addItem({
    productId: variant.id,
    name: `${t(product.title)} — ${pack.quantity} ${t('unidades')}`,
    price: variant.price,
    img: product.image,
    note: `${t(withNfc ? 'Com tag NFC' : 'Sem tag NFC')} · ${t(withPackaging ? 'Com embalagem individual' : 'Sem embalagem individual')}`,
  })

  return (
    <div style={{ display: 'grid', gap: 16, marginTop: 20 }}>
      <p style={{ margin: 0, color: 'var(--ink-soft)' }}>
        {t('Encomenda mínima de')} {KEYCHAIN_PACKS[0].quantity} {t('unidades')} · {formatPrice(startingWithNfc ? minimumNfcPrice : minimumStandardPrice)} {t(startingWithNfc ? 'com tag NFC e sem embalagem' : 'sem tag NFC e sem embalagem')}.
      </p>
      <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
        <legend className="kicker" style={{ marginBottom: 8 }}>{t('Quantidade')}</legend>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16 }}>
          {KEYCHAIN_PACKS.map(option => (
            <label key={option.quantity} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <input type="radio" name={`${group}-quantity`} checked={pack === option} onChange={() => setPack(option)} />
              {option.quantity} {t('unidades')}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
        <legend className="kicker" style={{ marginBottom: 8 }}>{t('Tag NFC')}</legend>
        <label style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8, padding: '6px 0' }}>
          <input type="radio" name={group} checked={!withNfc} onChange={() => setWithNfc(false)} />
          {t('Sem tag NFC')} · {formatPrice(standardPrice)}
          <small>({formatPrice(KEYCHAIN_STANDARD_UNIT_CENTS / 100)} {t('/ unidade')})</small>
        </label>
        <label style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8, padding: '6px 0' }}>
          <input type="radio" name={group} checked={withNfc} onChange={() => setWithNfc(true)} />
          {t('Com tag NFC')} · {nfcDiscount > 0 && <s>{formatPrice(pack.nfcPrice)}</s>} {formatPrice(nfcPrice)}
          {nfcDiscount > 0 && <small style={{ color: 'var(--terracotta)' }}>−{nfcDiscount}%</small>}
          <small>({Number.isInteger(nfcPrice * 100 / pack.quantity) ? '' : '≈ '}{formatPrice(nfcPrice / pack.quantity)} {t('/ unidade')})</small>
        </label>
      </fieldset>
      <label style={{ display: 'flex', alignItems: 'start', gap: 8 }}>
        <input type="checkbox" checked={withPackaging} onChange={event => setWithPackaging(event.target.checked)} />
        <span>
          {t('Embalagem individual')} · +{formatPrice(packagingPrice)}
          <small style={{ display: 'block', marginTop: 4, color: 'var(--ink-soft)' }}>
            {t('Cada chaveiro vai num saco transparente com a etiqueta no verso, pronto para entregar ao cliente.')}
          </small>
        </span>
      </label>
      <p style={{ margin: 0, color: 'var(--ink-soft)' }}>{t('Depois de finalizar a encomenda, pode enviar o logótipo pelo WhatsApp.')}</p>
      <BuyActions key={variant.id} ready total={variant.price} onAdd={addPack} onContinue={onDone} showContact={false} />
    </div>
  )
}
