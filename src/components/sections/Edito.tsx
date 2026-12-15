import { translate as t } from '../../i18n/translate'

const atelierPhotos = [
  { src: '/assets/products/deco/candeeiro-fluxo-1.webp', alt: 'Candeeiro Fluxo' },
  { src: '/assets/products/familia/estatua-fams2-1.webp', alt: 'Estátua de família' },
  { src: '/assets/products/sala/conjunto-arco-1.webp', alt: 'Conjunto Arco' },
  { src: '/assets/products/quarto/bandeja-porta-joias-folha-1.webp', alt: 'Bandeja porta-joias Folha' },
]

export function Edito() {
  return (
    <section id="atelier" className="atelier-section">
      <div className="shell atelier-intro">
        <div className="atelier-copy">
          <span className="kicker">{t('Atelier')}</span>
          <h2 className="serif">{t('Da imaginação')} <em>{t('à matéria')}{t(',')}</em> {t('sem pressa.')}</h2>
          <p>{t('Desenhamos e imprimimos cada peça numa impressora 3D num cantinho do nosso lar com muito amor e carinho — porque acreditamos que o teu espaço, assim como o nosso, merece ter a tua cara.')}</p>
        </div>
        <div className="atelier-gallery">
          {atelierPhotos.slice(0, 2).map(photo => (
            <img key={photo.src} src={photo.src} alt={t(photo.alt)} loading="lazy" />
          ))}
        </div>
        <div className="atelier-gallery">
          {atelierPhotos.slice(2).map(photo => (
            <img key={photo.src} src={photo.src} alt={t(photo.alt)} loading="lazy" />
          ))}
        </div>
      </div>

      <div className="shell" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 250px), 1fr))', gap: 24, margin: '48px auto 0' }}>
        <article id="sobre" style={{ borderTop: '1px solid var(--rule)', paddingTop: 20, scrollMarginTop: 120 }}>
          <h3 className="serif" style={{ fontSize: 32, fontWeight: 400, margin: '0 0 10px' }}>{t('A nossa história')}</h3>
          <p style={{ color: 'var(--ink-soft)', lineHeight: 1.65, margin: 0 }}>{t('A LusoPrint nasceu num cantinho da nossa casa, em Lisboa. É no nosso atelier que desenhamos e imprimimos em 3D peças para a casa, presentes e projetos personalizados.')}</p>
        </article>
        <article id="embalagem" style={{ borderTop: '1px solid var(--rule)', paddingTop: 20, scrollMarginTop: 120 }}>
          <h3 className="serif" style={{ fontSize: 32, fontWeight: 400, margin: '0 0 10px' }}>{t('Como embalamos')}</h3>
          <p style={{ color: 'var(--ink-soft)', lineHeight: 1.65, margin: 0 }}>{t('Preparamos cada encomenda com cuidado e protegemos as peças para a viagem.')}</p>
        </article>
        <article id="envios-internacionais" style={{ borderTop: '1px solid var(--rule)', paddingTop: 20, scrollMarginTop: 120 }}>
          <h3 className="serif" style={{ fontSize: 32, fontWeight: 400, margin: '0 0 10px' }}>{t('Envios internacionais')}</h3>
          <p style={{ color: 'var(--ink-soft)', lineHeight: 1.65, margin: '0 0 12px' }}>{t('Enviamos para fora de Portugal. Indica-nos o país e o código postal para confirmarmos a disponibilidade, o valor dos portes e o prazo antes de encomendares.')}</p>
          <a href="https://wa.me/351928419522" className="btn-ghost" target="_blank" rel="noreferrer">{t('Consultar envio pelo WhatsApp')} →</a>
        </article>
      </div>

    </section>
  )
}
