import { translate as t } from '../i18n/translate'
export const KEYCHAIN_PACKS = [
  { quantity: 50, nfcPrice: 74, packagingPrice: 10 },
  { quantity: 100, nfcPrice: 139, packagingPrice: 15 },
] as const

export const KEYCHAIN_PACK_PRODUCT_IDS = ['chaveiros', 'chaveiro-boquinha'] as const
export const KEYCHAIN_STANDARD_UNIT_CENTS = 129

export type KeychainPack = (typeof KEYCHAIN_PACKS)[number]

export function isKeychainPackProduct(id: string) {
  return KEYCHAIN_PACK_PRODUCT_IDS.some(productId => productId === id)
}

export function isKeychainPackVariant(id?: string) {
  return !!id && isKeychainPackProduct(id.split('-lote-')[0])
}

export function keychainNfcDiscountPercent(productId: string) {
  return productId === 'chaveiros' ? 15 : 0
}

export function keychainPackVariant(productId: string, pack: KeychainPack, withNfc: boolean, withPackaging: boolean) {
  const standardPrice = pack.quantity * KEYCHAIN_STANDARD_UNIT_CENTS / 100
  const nfcPrice = Math.round(pack.nfcPrice * (100 - keychainNfcDiscountPercent(productId))) / 100
  return {
    id: `${productId}-lote-${pack.quantity}-${withNfc ? 'nfc' : 'sem-nfc'}${withPackaging ? '-embalado' : ''}`,
    price: (withNfc ? nfcPrice : standardPrice) + (withPackaging ? pack.packagingPrice : 0),
  }
}

export const CUSTOM_KEYCHAIN_MINIMUM_QUANTITY = 50

export const EXCLUSIVE_KEYCHAIN_PRICES = { standard: 1.49, nfc: 1.69 } as const

export const BUTTERFLY_KEYCHAIN_PRICES = { standard: 2.10, nfc: 2.64 } as const

export const BUSINESS_SOLUTIONS = [
  { id: 'kit-nail-instrutor', tag: 'PERSONALIZÁVEL' as const, title: 'Kit Nail Instrutor', image: '/assets/empresas/IMG_3584-kit-nail-fundo-infinito.webp', description: 'Um recurso visual para formadoras, nail designers e profissionais de unhas que querem tornar as suas aulas mais claras e demonstrativas.\n\nProduzido em impressão 3D, o kit reúne um dedo com unha de encaixe, unhas em diferentes formatos, brocas demonstrativas e lixas, de acordo com a versão escolhida. As peças ampliadas ajudam a mostrar detalhes dos formatos, do posicionamento e dos movimentos durante as explicações, facilitando a visualização pelas alunas.\n\nTemos 10 modelos de brocas demonstrativas à escolha, com possibilidade de adicionar brocas extras por €7 cada. Personalize também o kit com o seu nome ou logótipo por mais €10. Disponível em 20 cm e 15 cm. Ideal para demonstrações em aulas presenciais, gravação de cursos e criação de conteúdo educativo.' },
  {
    id: 'kit-3d-standard',
    tag: 'LANÇAMENTO' as const,
    title: 'Kit 3D Padrão Standard — Côncavo e Convexo',
    price: 84,
    promotionalPrice: undefined,
    image: '/assets/empresas/kit-3d-standard/conjunto.webp',
    images: ['conjunto', 'frente', 'perfil', 'perspetiva'].map(photo => `/assets/empresas/kit-3d-standard/${photo}.webp`),
    description: 'Kit didático com três modelos de unha em 3D: standard, côncavo e convexo. As peças ampliadas ajudam a comparar os perfis durante demonstrações e formações.',
  },
  {
    id: 'kit-concova-convexa',
    tag: 'LANÇAMENTO' as const,
    title: 'Kit Côncova e Convexa',
    price: 69,
    image: '/assets/empresas/kit-concova-convexa/conjunto.webp',
    images: ['conjunto', 'concava', 'convexa'].map(photo => `/assets/empresas/kit-concova-convexa/${photo}.webp`),
    description: 'Kit didático com dois modelos de unha em 3D, um côncavo e um convexo, para comparar os perfis em aulas e demonstrações. O dedo tem 15 cm de altura.',
  },
  { id: 'kit-pedi-instrutor', title: 'Kit Pedi Instrutor', price: 70, image: '/assets/empresas/kit-pedi-capa.webp', images: ['/assets/empresas/kit-pedi-capa.webp', '/assets/empresas/kit-pedi-conjunto.webp', '/assets/empresas/kit-pedi-conjunto-perspetiva.webp', '/assets/empresas/kit-pedi-dedo-pedi.webp', '/assets/empresas/kit-pedi-dedo-detalhe.webp', '/assets/empresas/kit-pedi-brocas.webp', '/assets/empresas/kit-pedi-lixas.webp', '/assets/empresas/kit-pedi-comparacao.webp'], description: 'Desenvolvido para pedicures e podólogas, o Kit Pedi Instrutor torna as demonstrações nas formações mais claras para as alunas e facilita a explicação dos procedimentos aos clientes durante o atendimento.\n\nO kit inclui um dedo 3D com um modelo de unha, cinco modelos de brocas demonstrativas com suporte e dois tipos de lixa. Atualmente, acompanha um tipo de unha; estão previstos mais dois modelos para lançamento futuro.\n\nMaterial didático demonstrativo. As brocas e lixas não substituem ferramentas de uso profissional.' },
  {
    id: 'kit-podologia',
    tag: 'LANÇAMENTO' as const,
    title: 'Kit Podologia — Doenças Fúngicas',
    price: 100,
    image: '/assets/empresas/kit-podologia/conjunto.webp',
    images: ['/assets/empresas/kit-podologia/conjunto.webp', '/assets/empresas/kit-podologia/detalhe.webp', '/assets/empresas/kit-podologia/modelos-no-polegar.webp'],
    description: 'Kit didático com modelos 3D de dedos do pé que representam alterações das unhas associadas a doenças fúngicas, para aulas e demonstrações de podologia. Atualmente, estão disponíveis oito opções de modelos. Para um modelo totalmente personalizado, envie pelo WhatsApp uma fotografia do dedo real que pretende reproduzir em 3D.',
  },
  { id: 'organizador-atendimento-f1', tag: 'PERSONALIZÁVEL' as const, title: 'Organizador de atendimento (molde F1)', price: 15, image: '/assets/empresas/organizador-f1-galeria-01.webp', images: ['/assets/empresas/organizador-f1-galeria-01.webp', '/assets/empresas/organizador-atendimento-f1-areia-1.webp', '/assets/empresas/organizador-f1-galeria-02.webp', '/assets/empresas/organizador-f1-galeria-03.webp', '/assets/empresas/organizador-f1-galeria-04.webp', '/assets/empresas/organizador-f1-galeria-05.webp', '/assets/empresas/organizador-f1-galeria-06.webp'], description: 'Organizador de bancada para manter os moldes F1, o pote de gel e o pincel organizados e à mão durante o atendimento.' },
  { id: 'mini-mic', title: 'Mini Mic', price: 10, image: '/assets/empresas/mini-mic-capa.webp', images: ['/assets/empresas/mini-mic-capa.webp', '/assets/empresas/mini-mic-personalizado.webp'], description: 'A sua marca em cada conteúdo. O Mini Mic é um acessório em formato de minimicrofone, personalizado com o logótipo da sua empresa, para encaixar o seu microfone Hollyland ou DJI. Além de dar um toque cuidado e profissional ao visual dos seus vídeos, coloca a sua marca em destaque enquanto comunica com o público — criando conteúdo e dando visibilidade à sua empresa ao mesmo tempo. O encaixe é definido de acordo com a marca e o modelo do seu microfone.' },
  { id: 'brindes', title: 'Chaveiro Borboleta — Suporte para Telemóvel', image: '/assets/empresas/chaveiro-borboleta-suporte.webp', images: ['/assets/empresas/chaveiro-borboleta-suporte.webp', '/assets/empresas/chaveiro-borboleta-fundo-areia.webp', '/assets/empresas/chaveiro-borboleta-textura.webp'], description: 'Chaveiro em forma de borboleta que serve de suporte para o telemóvel. O abridor integrado levanta a patilha das latas sem usar as unhas, ajudando a preservar a manicure. É prático para nail designers e para quem usa unhas de gel ou alongamentos. Inclui o logótipo da cliente e está disponível com ou sem tag NFC.' },
  { id: 'chaveiros', title: 'Chaveiro de Esmalte Multifuncional', image: '/assets/empresas/chaveiros-personalizados-lilas.webp', images: ['/assets/empresas/chaveiros-personalizados-lilas.webp', '/assets/empresas/chaveiros-multifuncionais-esmalte.webp'], description: 'Lotes de 50 ou 100 chaveiros personalizados com o logótipo da sua marca incluído.' },
  { id: 'chaveiro-boquinha', title: 'Chaveiro Boquinha', image: '/assets/empresas/chaveiro-boquinha.webp', description: 'Chaveiro em formato de lábios com o logótipo da sua marca incluído. Disponível em lotes de 50 ou 100 unidades, com ou sem tag NFC e com opção de embalagem individual.' },
  { id: 'chaveiro-automotivo', title: 'Chaveiro Personalizado — Criação Exclusiva', image: '/assets/empresas/chaveiro-automotivo-personalizado.webp', description: 'Chaveiro desenvolvido à medida para uma empresa do setor automóvel. O formato do carro foi inspirado no logótipo do cliente, que também está aplicado na peça. Inclui um abridor de latas integrado e uma tag NFC. Ao aproximar um telemóvel compatível, a tag abre a página de avaliações da empresa no Google, de onde também é possível consultar o perfil da loja.' },
  { id: 'placas-nfc', title: 'Placas NFC', price: 35, image: '/assets/empresas/placa-luso-nfc-atual-1.webp', images: ['/assets/empresas/placa-luso-nfc-atual-1.webp', '/assets/empresas/placa-luso-nfc-atual-2.webp'], description: 'Uma ligação simples entre a sua marca e os seus clientes. Por €35, personalize a placa com até quatro redes sociais à sua escolha. Todas as ligações incluem tecnologia NFC, para aceder com um toque de telemóvel compatível. Se preferir, pode optar por QR Code em vez de NFC. Uma peça à medida da sua empresa, ideal para o balcão, a receção ou os seus eventos.' },
  { id: 'logomarca-nfc', title: 'Placa de Avaliação Google', image: '/assets/empresas/logomarca-nfc.svg', description: 'Placa com tecnologia NFC para facilitar as avaliações da sua empresa no Google. Basta aproximar um telemóvel compatível da placa para abrir diretamente a página de avaliação.' },
]

export const businessContact = (solution: string) => `https://wa.me/351928419522?text=${encodeURIComponent(`${t("Olá! Gostaria de saber mais sobre")} ${t(solution)} ${t("para a minha empresa.")}`)}`
