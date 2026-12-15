// SEO de cada página pública: título, descrição e imagem de partilha.
// Usado em dois sítios: no build (scripts/seo.ts escreve o HTML de cada rota, o sitemap.xml e o robots.txt)
// e no navegador (RouteSeo atualiza o <head> ao mudar de página).
// Página nova pública? Acrescentar aqui. Títulos até ~60 caracteres, descrições até ~155, em pt-PT.
import { DIARIO, UNIVERSOS } from '../data'
import { ALL_SHOP_PRODUCTS, type ShopProduct } from '../data/shop'
import { LANDINGS, type Landing } from '../data/landings'

export const SITE_URL = 'https://www.lusoprint.com'
export const SITE_NAME = 'Lusoprint'
export const DEFAULT_IMAGE = '/assets/brand/logo-fundo-areia.png'

export type PageMeta = {
  path: string
  title: string
  description: string
  image?: string
  /** Prioridade no sitemap (0–1). */
  priority?: number
  /** Dados estruturados (JSON-LD) da página. */
  jsonLd?: object
}

// Como as pessoas escrevem a marca na pesquisa ("luso print" separado também tem de nos encontrar).
export const BRAND_VARIANTS = ['LusoPrint', 'Luso Print', 'Lusoprint 3D']

const HOME: PageMeta = {
  path: '/',
  title: 'Impressão 3D personalizada em Lisboa | Lusoprint',
  description: 'Ateliê de impressão 3D em Lisboa. Presentes personalizados, decoração, figuras da família e placas NFC, feitos por encomenda e enviados para todo o país.',
  priority: 1,
  get jsonLd() { return organizationJsonLd() },
}

export function productPath(id: string): string {
  return `/loja/produto/${encodeURIComponent(id)}`
}

function landingMeta(l: Landing): PageMeta {
  return {
    path: l.path,
    title: l.seoTitle,
    description: l.seoDescription,
    image: l.heroImg,
    priority: 0.8,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: l.faq.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
    },
  }
}

function priceLabel(p: ShopProduct): string {
  if (p.quoteOnly) return 'Preço sob consulta'
  if (p.comingSoon) return 'Disponível em breve'
  const value = Number.isInteger(p.price) ? String(p.price) : p.price.toFixed(2).replace('.', ',')
  return `${p.priceFrom ? 'Desde ' : ''}€${value}`
}

/** SEO de um produto da loja (também os criados no admin, com os preços/fotos atuais). */
export function productMeta(p: ShopProduct): PageMeta {
  const universo = UNIVERSOS.find(u => u.id === p.universoId)?.nome
  const description = p.description
    ? clip(p.description)
    : clip(`${p.name}${universo ? ` (${universo})` : ''} impresso em 3D por encomenda no ateliê Lusoprint, em Lisboa. ${priceLabel(p)}. Envio para todo o país.`)
  return {
    path: productPath(p.id),
    title: `${p.name} — impressão 3D | Lusoprint`,
    description,
    image: p.img,
    priority: 0.7,
    jsonLd: productJsonLd(p, description),
  }
}

function productJsonLd(p: ShopProduct, description: string) {
  const images = [...new Set([p.img, ...(p.imgs ?? [])])].filter(Boolean).slice(0, 6).map(absoluteUrl)
  const product: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    '@id': absoluteUrl(productPath(p.id)) + '#produto',
    name: p.name,
    description,
    image: images,
    sku: p.id,
    brand: { '@type': 'Brand', name: SITE_NAME },
    material: 'Impressão 3D',
  }
  if (!p.quoteOnly && p.price > 0) {
    product.offers = {
      '@type': 'Offer',
      url: absoluteUrl(productPath(p.id)),
      price: p.price.toFixed(2),
      priceCurrency: 'EUR',
      availability: p.comingSoon ? 'https://schema.org/PreOrder' : 'https://schema.org/MadeToOrder',
      itemCondition: 'https://schema.org/NewCondition',
      seller: { '@id': `${SITE_URL}/#loja` },
      // Termos: 14 dias para devolver, exceto produtos personalizados.
      hasMerchantReturnPolicy: p.tag === 'PERSONALIZÁVEL'
        ? { '@type': 'MerchantReturnPolicy', applicableCountry: 'PT', returnPolicyCategory: 'https://schema.org/MerchantReturnNotPermitted' }
        : {
            '@type': 'MerchantReturnPolicy',
            applicableCountry: 'PT',
            returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
            merchantReturnDays: 14,
            returnMethod: 'https://schema.org/ReturnByMail',
          },
    }
  }
  return product
}

// Uma descrição por universo da loja (/loja/<id>). Universo sem entrada aqui usa o texto genérico.
const UNIVERSO_META: Record<string, { title: string; description: string }> = {
  natal: {
    title: 'Enfeites de Natal em impressão 3D | Lusoprint',
    description: 'Bolas de Natal, presépio, miniárvore e placa Feliz Natal impressos em 3D em Lisboa. Decoração de Natal personalizada com envio para todo o país.',
  },
  mamaes: {
    title: 'Presentes para a família impressos em 3D | Lusoprint',
    description: 'Estátuas de família e a sua família em estilo Funko, impressas em 3D e personalizadas. Uma prenda única para mães, pais e avós, feita em Lisboa.',
  },
  pets: {
    title: 'Quadros personalizados de pets em 3D | Lusoprint',
    description: 'Quadros com o nome e a silhueta do seu cão ou gato, impressos em 3D por encomenda. Presentes personalizados para quem ama animais.',
  },
  bebes: {
    title: 'Decoração personalizada para bebés e crianças | Lusoprint',
    description: 'Letreiros com nome, quadros, porta-maternidade e brinquedos sensoriais Montessori impressos em 3D. Decoração de quarto de bebé feita em Lisboa.',
  },
  cozinha: {
    title: 'Acessórios de cozinha impressos em 3D | Lusoprint',
    description: 'Boleiras, mini adega, suporte de vinho, porta-cápsulas e porta-talheres impressos em 3D. Objetos de cozinha com design, feitos em Lisboa.',
  },
  sala: {
    title: 'Decoração de sala impressa em 3D: vasos e mais | Lusoprint',
    description: 'Vasos, bandejas, conjuntos decorativos e porta-chaves de parede impressos em 3D. Decoração de sala minimalista, feita por encomenda em Lisboa.',
  },
  quarto: {
    title: 'Decoração de quarto impressa em 3D | Lusoprint',
    description: 'Aparadores de livros, porta-joias, organizadores e esculturas impressos em 3D para o quarto. Peças de design feitas em pequenas séries em Lisboa.',
  },
  escrit: {
    title: 'Acessórios de escritório impressos em 3D | Lusoprint',
    description: 'Suportes para iPad, telemóvel e auscultadores, porta-canetas e organizadores de secretária impressos em 3D. Feitos em Lisboa.',
  },
  organiz: {
    title: 'Organizadores impressos em 3D para casa | Lusoprint',
    description: 'Organizadores de chá, de cintos e de secretária, e aparadores de livros impressos em 3D. Arrumação com design, feita por encomenda.',
  },
  deco: {
    title: 'Objetos de decoração impressos em 3D | Lusoprint',
    description: 'Candeeiros, peças decorativas e esculturas impressas em 3D em Lisboa. Decoração de autor em pequenas séries, com envio para todo o país.',
  },
}

export function staticPages(): PageMeta[] {
  const universos: PageMeta[] = UNIVERSOS.map(u => {
    const m = UNIVERSO_META[u.id]
    return {
      path: `/loja/${u.id}`,
      title: m?.title ?? `${u.nome} — peças impressas em 3D | Lusoprint`,
      description: m?.description ?? `${u.nome}: objetos impressos em 3D por encomenda no ateliê Lusoprint, em Lisboa. Envio para todo o país.`,
      image: u.img,
      priority: 0.8,
    }
  })
  const posts: PageMeta[] = DIARIO.map(d => ({
    path: `/diario/${d.id}`,
    title: `${d.ttl.replace(/\.$/, '')} | Lusoprint`,
    description: clip(d.lead),
    image: d.img,
    priority: 0.5,
  }))
  return [
    HOME,
    {
      path: '/loja',
      title: 'Loja de impressão 3D: decoração e presentes | Lusoprint',
      description: 'Decoração, presentes personalizados e objetos para a casa impressos em 3D em Lisboa. Escolha a cor, encomende online e receba em todo o país.',
      priority: 0.9,
    },
    ...universos,
    {
      path: '/beauty',
      title: 'Kits 3D para nail designers e formação | Lusoprint',
      description: 'Kit Nail Instrutor, suportes de brocas, kits de pedicure e moldes impressos em 3D para manicure, nail designers e formadoras. Feitos em Lisboa.',
      priority: 0.8,
    },
    {
      path: '/empresas',
      title: 'Placas NFC e porta-chaves personalizados | Lusoprint',
      description: 'Placas NFC para avaliações no Google, porta-chaves e brindes com a sua marca, impressos em 3D nas cores da empresa. Orçamento por encomenda.',
      priority: 0.8,
    },
    {
      path: '/colecao-biblica',
      title: 'Coleção Bíblica em 3D — A Vida de Jesus | Lusoprint',
      description: 'Esculturas da vida de Jesus impressas em 3D: anunciação, nascimento e outras cenas bíblicas. Peças de devoção feitas à mão em Lisboa.',
      priority: 0.7,
    },
    {
      path: '/diario',
      title: 'Diário — ideias de decoração e impressão 3D | Lusoprint',
      description: 'Histórias por trás das peças, ideias de decoração e o dia a dia do ateliê de impressão 3D Lusoprint, em Lisboa.',
      priority: 0.6,
    },
    ...LANDINGS.map(landingMeta),
    ...posts,
    ...ALL_SHOP_PRODUCTS.map(productMeta),
    {
      path: '/termos',
      title: 'Termos, envios e devoluções | Lusoprint',
      description: 'Condições de venda, prazos de fabrico, envios CTT, devoluções e privacidade da loja Lusoprint.',
      priority: 0.2,
    },
  ]
}

/** Meta da página no caminho dado, ou null para páginas privadas/desconhecidas. */
export function metaForPath(pathname: string): PageMeta | null {
  const path = pathname !== '/' ? pathname.replace(/\/+$/, '') : '/'
  return staticPages().find(p => p.path === path) ?? null
}

export function absoluteUrl(path: string): string {
  return SITE_URL + encodeURI(path)
}

function clip(text: string, max = 155): string {
  if (text.length <= max) return text
  return text.slice(0, max - 1).replace(/\s+\S*$/, '') + '…'
}

/** Dados estruturados da loja (página inicial). */
export function organizationJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'OnlineStore',
        '@id': `${SITE_URL}/#loja`,
        name: SITE_NAME,
        alternateName: BRAND_VARIANTS,
        url: `${SITE_URL}/`,
        logo: absoluteUrl('/assets/brand/logo-final.png'),
        image: absoluteUrl(DEFAULT_IMAGE),
        description: HOME.description,
        email: 'lusoprint3d@gmail.com',
        telephone: '+351928419522',
        sameAs: ['https://instagram.com/lusoprint', 'https://tiktok.com/@luso.print'],
        address: { '@type': 'PostalAddress', addressLocality: 'Lisboa', addressCountry: 'PT' },
        areaServed: { '@type': 'Country', name: 'Portugal' },
        knowsAbout: ['Impressão 3D', 'Presentes personalizados', 'Decoração', 'Placas NFC'],
      },
      {
        '@type': 'WebSite',
        '@id': `${SITE_URL}/#site`,
        name: SITE_NAME,
        alternateName: BRAND_VARIANTS,
        url: `${SITE_URL}/`,
        inLanguage: 'pt-PT',
        publisher: { '@id': `${SITE_URL}/#loja` },
      },
    ],
  }
}
