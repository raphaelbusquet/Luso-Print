import { useId, useState } from 'react'
import { businessContact, BUTTERFLY_KEYCHAIN_PRICES, CUSTOM_KEYCHAIN_MINIMUM_QUANTITY, EXCLUSIVE_KEYCHAIN_PRICES } from '../../data/empresas'
import { translate as t } from '../../i18n/translate'
import { formatPrice } from '../../lib/formatPrice'

const VOLUME_MINIMUM = 51
const NAME_TAG_UNIT_CENTS = 30

const BUTTERFLY_OPTIONS = [
  { label: 'Sem tag NFC', price: BUTTERFLY_KEYCHAIN_PRICES.standard, volumePrice: 1.95 },
  { label: 'Com tag NFC', price: BUTTERFLY_KEYCHAIN_PRICES.nfc, volumePrice: 2.39 },
]

const EXCLUSIVE_OPTIONS = [
  { label: 'Sem tag NFC', price: EXCLUSIVE_KEYCHAIN_PRICES.standard, volumePrice: EXCLUSIVE_KEYCHAIN_PRICES.standard },
  { label: 'Com tag NFC', price: EXCLUSIVE_KEYCHAIN_PRICES.nfc, volumePrice: EXCLUSIVE_KEYCHAIN_PRICES.nfc },
]

export function CustomKeychainOptions({ title, exclusive = false }: { title: string; exclusive?: boolean }) {
  const group = useId()
  const options = exclusive ? EXCLUSIVE_OPTIONS : BUTTERFLY_OPTIONS
  const [selected, setSelected] = useState(options[0])
  const [withNameTags, setWithNameTags] = useState(false)
  const [quantityInput, setQuantityInput] = useState(String(CUSTOM_KEYCHAIN_MINIMUM_QUANTITY))
  const quantity = Number(quantityInput)
  const validQuantity = Number.isSafeInteger(quantity) && quantity >= CUSTOM_KEYCHAIN_MINIMUM_QUANTITY
  const priceFor = (option: (typeof options)[number]) => quantity >= VOLUME_MINIMUM ? option.volumePrice : option.price
  const unitPrice = priceFor(selected)
  const nameTagsCents = withNameTags ? NAME_TAG_UNIT_CENTS : 0
  const nameTagsTotal = quantity * nameTagsCents / 100
  const total = quantity * (Math.round(unitPrice * 100) + nameTagsCents) / 100
  const orderUrl = new URL(businessContact(title))
  orderUrl.searchParams.set('text', [
    `${t('Olá! Gostaria de encomendar')} ${quantity} × ${t(title)}.`,
    `${t(selected.label)} · ${formatPrice(unitPrice)} ${t('/ unidade')}`,
    ...(withNameTags ? [`${quantity} × ${t('Etiqueta personalizada com nome')} · ${formatPrice(nameTagsTotal)}`, t('Vou enviar também os nomes para as etiquetas.')] : []),
    `${t('Total:')} ${formatPrice(total)}`,
    t('Vou enviar o ficheiro do meu logótipo nesta conversa.'),
  ].join('\n'))

  return (
    <div style={{ display: 'grid', gap: 16, marginTop: 20 }}>
      <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
        <legend className="kicker" style={{ marginBottom: 8 }}>{t('Tag NFC')}</legend>
        {options.map(option => (
          <label key={option.label} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 0' }}>
            <input type="radio" name={group} checked={selected === option} onChange={() => setSelected(option)} />
            {t(option.label)} · {formatPrice(priceFor(option))} {t('/ unidade')}
          </label>
        ))}
      </fieldset>
      <label style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        {t('Quantidade')}
        <input type="number" min={CUSTOM_KEYCHAIN_MINIMUM_QUANTITY} step={1} value={quantityInput}
          onChange={event => setQuantityInput(event.target.value)} aria-invalid={!validQuantity}
          aria-describedby={`${group}-minimum`}
          style={{ width: 84, padding: 7, border: '1px solid var(--rule)', borderRadius: 4, font: 'inherit' }} />
      </label>
      <small id={`${group}-minimum`} style={{ color: validQuantity ? 'var(--ink-soft)' : 'var(--terracotta)' }}>
        {t('Encomenda mínima de')} {CUSTOM_KEYCHAIN_MINIMUM_QUANTITY} {t('unidades')}.
      </small>
      {!exclusive && (
        <>
          <small style={{ color: 'var(--ink-soft)' }}>
            {t('A partir de 51 unidades: 1,95 € sem tag NFC ou 2,39 € com tag NFC, por unidade.')}
          </small>
          <label style={{ display: 'flex', alignItems: 'start', gap: 8 }}>
            <input type="checkbox" checked={withNameTags} onChange={event => setWithNameTags(event.target.checked)} />
            <span>
              {t('Etiqueta personalizada com nome')} · +{formatPrice(NAME_TAG_UNIT_CENTS / 100)} {t('/ unidade')}
              <small style={{ display: 'block', marginTop: 4, color: 'var(--ink-soft)' }}>
                {t('Uma etiqueta por chaveiro. Envie os nomes pelo WhatsApp.')}
              </small>
            </span>
          </label>
        </>
      )}
      {validQuantity && <strong aria-live="polite">{t('Total:')} {formatPrice(total)}</strong>}
      <p style={{ margin: 0, color: 'var(--ink-soft)' }}>{t('Ao abrir o WhatsApp, anexe o ficheiro do seu logótipo à conversa.')}</p>
      <a href={validQuantity ? orderUrl.toString() : undefined} aria-disabled={!validQuantity} target="_blank" rel="noopener noreferrer" className="btn-ghost" style={{ justifySelf: 'start', opacity: validQuantity ? 1 : .5 }}>
        {t('Pedir pelo WhatsApp')}
      </a>
    </div>
  )
}
