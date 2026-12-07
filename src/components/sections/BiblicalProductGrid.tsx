import { useState } from 'react'
import { businessContact } from '../../data/empresas'
import { BIBLICAL_PIECES } from '../../data/biblical-collection'
import { translate as t } from '../../i18n/translate'
import { ProductOverlay } from '../ui/ProductOverlay'

export function BiblicalProductGrid() {
  const [selectedPiece, setSelectedPiece] = useState<(typeof BIBLICAL_PIECES)[number] | null>(null)

  const priceInquiry = selectedPiece && new URL(businessContact(selectedPiece.title))
  if (selectedPiece && priceInquiry) {
    priceInquiry.searchParams.set(
      'text',
      `${t('Olá! Gostaria de saber o preço da peça')} “${t(selectedPiece.title)}” (${t(selectedPiece.reference)}).`,
    )
  }

  return (
    <>
      <section className="biblical-product-grid" aria-label={t('Coleção Bíblica — A Vida de Jesus')}>
        {BIBLICAL_PIECES.map(piece => (
          <article id={piece.id} key={piece.id} className="catalog-card biblical-product-card">
            <button type="button" className="biblical-product-link" onClick={() => setSelectedPiece(piece)} aria-haspopup="dialog">
              <span className="biblical-product-media">
                <img src={piece.image} alt={t(piece.alt)} style={{ objectPosition: piece.photoPosition ?? 'center 60%' }} />
                <span className="catalog-details">{t('Sob consulta')}</span>
              </span>
              <span className="catalog-card-info">
                <span className="serif">{t(piece.title)}</span>
                <small>{t(piece.reference)}</small>
              </span>
            </button>
          </article>
        ))}
      </section>
      {selectedPiece && priceInquiry && (
        <ProductOverlay title={t(selectedPiece.title)} onClose={() => setSelectedPiece(null)}>
          <div className="biblical-piece-detail">
            <img src={selectedPiece.image} alt={t(selectedPiece.alt)} style={{ objectPosition: selectedPiece.photoPosition ?? 'center 60%' }} />
            <div>
              <p className="kicker">{t(selectedPiece.reference)}</p>
              <h2 className="serif">{t(selectedPiece.title)}</h2>
              <p>{t(selectedPiece.description)}</p>
              <a href={priceInquiry.toString()} className="btn btn-solid" target="_blank" rel="noopener noreferrer">
                {t('Consultar preço pelo WhatsApp')}
              </a>
            </div>
          </div>
        </ProductOverlay>
      )}
    </>
  )
}
