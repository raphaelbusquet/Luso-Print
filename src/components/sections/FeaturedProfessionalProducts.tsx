import { formatPrice } from '../../lib/formatPrice'
import { useState } from 'react'
import { BUSINESS_SOLUTIONS } from '../../data/empresas'
import { useBusinessSolutions, useNailKitPrices } from '../../lib/liveBeauty'
import { useIsMobile } from '../../hooks/useIsMobile'
import { BusinessProductModal } from '../ui/BusinessProductModal'

const FEATURED_IDS = ['kit-nail-instrutor', 'kit-pedi-instrutor', 'organizador-atendimento-f1']
type Solution = (typeof BUSINESS_SOLUTIONS)[number]

export function FeaturedProfessionalProducts() {
  const [selected, setSelected] = useState<Solution | null>(null)
  const mobile = useIsMobile()
  const live = useBusinessSolutions()
  const nailKit = useNailKitPrices()
  const products = FEATURED_IDS.map(id => live.find(item => item.id === id)!).filter(Boolean)

  const priceLabel = (product: Solution) => {
    const sale = 'promotionalPrice' in product && typeof product.promotionalPrice === 'number' ? product.promotionalPrice : null
    const regular = sale ?? ('price' in product && typeof product.price === 'number' ? product.price : nailKit.from)
    const amount = formatPrice(regular)
    return product.id === 'kit-nail-instrutor' ? `Desde ${amount}` : amount
  }

  return (
    <section id="produtos-profissionais" style={{ background: 'var(--linen)', padding: mobile ? '48px 0 56px' : '64px 0 84px' }}>
      <div className="shell-wide">
        <div style={{ display: 'flex', alignItems: 'end', justifyContent: 'space-between', gap: 24, marginBottom: mobile ? 24 : 36, flexWrap: 'wrap' }}>
          <div>
            <p className="kicker" style={{ color: 'var(--ink-mute)', margin: '0 0 12px' }}>FORMAÇÃO &amp; DEMONSTRAÇÃO</p>
            <h1 className="serif" style={{ fontWeight: 400, fontSize: mobile ? 'clamp(27px, 8vw, 36px)' : 54, lineHeight: 1.05, margin: 0 }}>Os essenciais para profissionais</h1>
          </div>
          <a href="/beauty#kit-nail-instrutor" className="btn-ghost" style={{ whiteSpace: 'nowrap' }}>Ver todos os detalhes →</a>
        </div>
        <div
          role={mobile ? 'region' : undefined}
          aria-label={mobile ? 'Carrossel de produtos profissionais' : undefined}
          tabIndex={mobile ? 0 : undefined}
          style={{
            display: 'grid',
            gap: mobile ? 12 : 24,
            ...(mobile ? {
              gridAutoFlow: 'column',
              gridTemplateColumns: 'none',
              gridAutoColumns: '82vw',
              overflowX: 'auto',
              scrollSnapType: 'x mandatory',
              paddingBlock: 4,
            } : {
              gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
            }),
          }}
        >
          {products.map(product => {
            const amount = priceLabel(product)
            return (
              <button key={product.id} type="button" onClick={() => setSelected(product)} aria-label={`Ver ${product.title}`} style={{ scrollSnapAlign: mobile ? 'start' : undefined, display: 'flex', flexDirection: 'column', minWidth: 0, padding: 0, textAlign: 'left', color: 'var(--ink)', background: 'transparent', border: '1px solid var(--rule)', borderRadius: 6, cursor: 'pointer', overflow: 'hidden', transition: 'transform 180ms ease, box-shadow 180ms ease' }} onMouseEnter={event => { event.currentTarget.style.transform = 'translateY(-3px)'; event.currentTarget.style.boxShadow = '0 14px 32px rgba(38,34,30,.09)' }} onMouseLeave={event => { event.currentTarget.style.transform = 'none'; event.currentTarget.style.boxShadow = 'none' }}>
                <div style={{ width: '100%', flexShrink: 0, position: 'relative', aspectRatio: '1 / 1', background: '#eee8df', overflow: 'hidden' }}>
                  <img src={product.image} alt={product.title} loading="eager" style={{ display: 'block', position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center' }} />
                </div>
                <div style={{ width: '100%', flex: 1, boxSizing: 'border-box', background: 'var(--paper)', padding: mobile ? '12px 14px 16px' : '20px 22px 24px' }}>
                  <p className="kicker" style={{ margin: '0 0 8px', color: 'var(--ink-mute)', fontSize: 11 }}>LUSO PRINT · PROFISSIONAL</p>
                  <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', flexDirection: mobile ? 'column' : 'row', gap: mobile ? 4 : 12 }}>
                    <h2 className="serif" style={{ fontWeight: 400, fontSize: mobile ? 19 : 27, margin: 0 }}>{product.title}</h2>
                    <span style={{ fontFamily: 'var(--serif)', fontSize: mobile ? 16 : 21, whiteSpace: mobile ? 'nowrap' : 'normal', textAlign: mobile ? 'left' : 'right', color: 'var(--ink)' }}>{amount}</span>
                  </div>
                </div>
              </button>
            )
          })}
        </div>
      </div>
      {selected && <BusinessProductModal key={selected.id} solution={live.find(x => x.id === selected.id) ?? selected} onClose={() => setSelected(null)} />}
    </section>
  )
}
