import { Link } from 'react-router-dom'
import { translate as t } from '../../i18n/translate'

export function SeasonalHero() {
  return (
    <>
      <section className="seasonal-hero">
        <div className="shell seasonal-hero-grid">
          <div>
            <h1 className="serif">{t('Neste Natal,')} <em>{t('ofereça com alma.')}</em></h1>
            <p>{t('Peças de Natal para decorar a casa e oferecer.')}</p>
            <Link to="/loja/natal" className="btn btn-solid">{t('Ver coleção de Natal')}</Link>
          </div>
          <img src="/assets/products/natal/placa-feliz-natal-2.png" alt={t('Placa decorativa Feliz Natal')} fetchPriority="high" />
        </div>
      </section>
      <section className="shell home-nail-feature">
        <img src="/assets/empresas/IMG_3584-kit-nail-fundo-infinito.png" alt={t('Kit Nail Instrutor')} />
        <div>
          <h2 className="serif">{t('Produtos para nail designers')}</h2>
          <p>{t('Peças didáticas e acessórios para formação, demonstrações e atendimento.')}</p>
          <Link to="/beauty" className="btn-ghost">{t('Explorar Beauty & Formação')} →</Link>
        </div>
      </section>
    </>
  )
}
