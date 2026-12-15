// Páginas de entrada para pesquisas no Google (uma por intenção de compra).
// Cada uma aponta para produtos que já existem na loja; o SEO (título, descrição, FAQ) vem daqui para
// src/seo/meta.ts. Mudar um texto aqui muda a página e o que o Google lê.

export type LandingItem = {
  name: string
  text: string
  img: string
  href: string
  price?: string
}

export type Landing = {
  path: string
  seoTitle: string
  seoDescription: string
  kicker: string
  title: string
  lead: string
  heroImg: string
  heroAlt: string
  items: LandingItem[]
  steps: { title: string; text: string }[]
  faq: { q: string; a: string }[]
  cta: { label: string; href: string }
  whatsappText: string
}

const BASE_FAQ = {
  prazo: {
    q: 'Quanto tempo demora a encomenda?',
    a: 'Cada peça é impressa em 3D no nosso ateliê em Lisboa depois da confirmação da encomenda. O prazo habitual de produção e entrega é de 5 a 10 dias úteis; nas peças personalizadas confirmamos o prazo consigo.',
  },
  envio: {
    q: 'Enviam para todo o país?',
    a: 'Sim. Enviamos por CTT para Portugal continental e ilhas, e também para o estrangeiro. Os portes são calculados no checkout e o envio é gratuito em Portugal continental acima de €90.',
  },
  pagamento: {
    q: 'Como posso pagar?',
    a: 'No site pode pagar com cartão, MB WAY ou transferência bancária. Se preferir, também pode encomendar pelo WhatsApp.',
  },
}

export const LANDINGS: Landing[] = [
  {
    path: '/bonecos-personalizados-familia',
    seoTitle: 'Bonecos personalizados da família em 3D | Lusoprint',
    seoDescription: 'Bonecos personalizados da sua família em estilo Funko, impressos em 3D em Lisboa. De 1 a 4 pessoas, a partir de €24. Uma prenda única com envio para todo o país.',
    kicker: 'Família · Personalizável',
    title: 'Bonecos personalizados da sua família, impressos em 3D',
    lead: 'Transformamos a sua família em bonecos cheios de personalidade, no estilo Funko. Uma prenda para aniversários, Dia da Mãe, Dia do Pai, casamentos ou para ter na estante, feita à mão no nosso ateliê em Lisboa.',
    heroImg: '/assets/products/familia/familia-funko-capa.webp',
    heroAlt: 'Bonecos personalizados de uma família em estilo Funko impressos em 3D',
    items: [
      { name: 'Sua Família em Funko', text: 'De uma a quatro pessoas, personalizadas a partir das suas indicações.', img: '/assets/products/familia/familia-funko-logo-capa.webp', href: '/loja/produto/familia-funko', price: 'Desde €24' },
      { name: 'Estátua Toda Família', text: 'Estatuetas minimalistas da família, em branco, preto ou cinza.', img: '/assets/products/familia/estatua-toda-familia-capa.webp', href: '/loja/produto/familia-estatua-familia', price: '€26' },
      { name: 'Estátua Família S2', text: 'Conjunto de estatuetas com bandeja de apoio, para celebrar quem mais gosta.', img: '/assets/products/familia/estatua-fams2-1.webp', href: '/loja/produto/familia-estatua-fams2', price: '€32' },
    ],
    steps: [
      { title: 'Escolha a composição', text: 'Uma, duas, três ou quatro pessoas: o preço muda com o número de figuras.' },
      { title: 'Conte-nos como é a família', text: 'Combinamos consigo os detalhes de cada pessoa para a peça ficar parecida.' },
      { title: 'Imprimimos e enviamos', text: 'A peça é impressa em 3D, acabada à mão e enviada por CTT.' },
    ],
    faq: [
      { q: 'Quanto custa um boneco personalizado da família?', a: 'A Família em Funko custa €24 com uma pessoa, €32 com duas, €46 com três e €58 com quatro pessoas.' },
      { q: 'Os bonecos ficam parecidos com a minha família?', a: 'Cada figura é personalizada com os detalhes que nos indica, como o cabelo, a roupa ou os acessórios, mantendo o estilo Funko.' },
      { q: 'Posso devolver um boneco personalizado?', a: 'Por ser feito à medida, um produto personalizado não pode ser devolvido, exceto em caso de defeito de fabrico.' },
      BASE_FAQ.prazo,
      BASE_FAQ.envio,
    ],
    cta: { label: 'Criar a minha família', href: '/loja/produto/familia-funko' },
    whatsappText: 'Olá! Gostaria de encomendar bonecos personalizados da minha família.',
  },
  {
    path: '/placa-nfc-avaliacoes-google',
    seoTitle: 'Placa NFC para avaliações Google e redes sociais | Lusoprint',
    seoDescription: 'Placas NFC personalizadas para receber avaliações no Google e abrir as suas redes sociais com um toque do telemóvel. Impressas em 3D nas cores da sua marca, em Lisboa.',
    kicker: 'Para empresas · NFC',
    title: 'Placa NFC para avaliações no Google e redes sociais',
    lead: 'O cliente aproxima o telemóvel da placa e abre logo a página de avaliação da sua empresa no Google, o seu Instagram ou o WhatsApp. Sem apps nem pesquisas. Fazemos a placa em impressão 3D, com o seu logótipo e as cores da sua marca.',
    heroImg: '/assets/empresas/placa-luso-nfc-atual-1.webp',
    heroAlt: 'Placa NFC personalizada impressa em 3D com redes sociais de uma empresa',
    items: [
      { name: 'Placas NFC', text: 'Até quatro redes sociais à escolha, cada uma com a sua tag NFC. Também disponível com QR Code.', img: '/assets/empresas/placa-luso-nfc-atual-1.webp', href: '/empresas#placas-nfc', price: '€35' },
      { name: 'Placa de Avaliação Google', text: 'Leva o cliente diretamente à página de avaliação da sua empresa no Google.', img: '/assets/empresas/logomarca-nfc.svg', href: '/empresas#logomarca-nfc', price: 'Sob orçamento' },
      { name: 'Porta-chaves com NFC', text: 'Brindes com o seu logótipo, em lotes, com ou sem tag NFC.', img: '/assets/empresas/chaveiro-boquinha.webp', href: '/empresas#chaveiro-boquinha' },
    ],
    steps: [
      { title: 'Diga-nos os links', text: 'Página de avaliação do Google, Instagram, WhatsApp, site: até quatro ligações.' },
      { title: 'Desenhamos com a sua marca', text: 'Logótipo, cores e formato pensados para o balcão, a receção ou eventos.' },
      { title: 'Pronto a usar', text: 'Gravamos as suas ligações nas tags NFC: basta encostar o telemóvel.' },
    ],
    faq: [
      { q: 'Como funciona uma placa NFC de avaliações Google?', a: 'A placa tem uma tag NFC com o link da página de avaliação da sua empresa. Ao aproximar um telemóvel compatível, a página abre sozinha e o cliente só tem de escolher as estrelas e escrever.' },
      { q: 'Funciona em todos os telemóveis?', a: 'A maioria dos iPhone e Android recentes lê NFC. Para telemóveis sem NFC, a placa pode levar também um QR Code.' },
      { q: 'Quanto custa a placa NFC?', a: 'A placa NFC com até quatro redes sociais custa €35. A placa de avaliação Google e os porta-chaves em lote são feitos sob orçamento.' },
      { q: 'Posso pôr o logótipo da minha empresa?', a: 'Sim. Cada placa é personalizada com o seu logótipo e as cores da sua marca.' },
      BASE_FAQ.envio,
      BASE_FAQ.pagamento,
    ],
    cta: { label: 'Ver as soluções para empresas', href: '/empresas' },
    whatsappText: 'Olá! Gostaria de um orçamento para uma placa NFC de avaliações Google.',
  },
  {
    path: '/material-didatico-unhas-3d',
    seoTitle: 'Material didático 3D para formação de unhas | Lusoprint',
    seoDescription: 'Kits didáticos em impressão 3D para formadoras e nail designers: dedo com unha de encaixe, formatos de unha, brocas demonstrativas, kits de pedicure e podologia.',
    kicker: 'Beauty & Formação',
    title: 'Material didático 3D para formadoras e nail designers',
    lead: 'Peças ampliadas, impressas em 3D, para mostrar formatos de unha, curvaturas e o uso de cada broca nas suas aulas, presenciais ou gravadas. Feito em Lisboa, com o seu nome ou logótipo se quiser.',
    heroImg: '/assets/empresas/IMG_3584-kit-nail-fundo-infinito.webp',
    heroAlt: 'Kit Nail Instrutor impresso em 3D com dedo, unhas e brocas demonstrativas',
    items: [
      { name: 'Kit Nail Instrutor', text: 'Dedo com unha de encaixe, formatos de unha, brocas demonstrativas e lixas, em 15 ou 20 cm.', img: '/assets/empresas/IMG_3584-kit-nail-fundo-infinito.webp', href: '/beauty#kit-nail-instrutor', price: 'Desde €59' },
      { name: 'Kit 3D Padrão Standard', text: 'Três modelos de unha (standard, côncavo e convexo) para comparar perfis.', img: '/assets/empresas/kit-3d-standard/conjunto.webp', href: '/beauty#kit-3d-standard', price: '€84' },
      { name: 'Kit Pedi Instrutor', text: 'Material de demonstração para aulas de pedicure.', img: '/assets/empresas/kit-pedi-capa.webp', href: '/beauty#kit-pedi-instrutor', price: '€70' },
      { name: 'Kit Podologia — Doenças Fúngicas', text: 'Modelos de dedos do pé com alterações das unhas, para aulas de podologia.', img: '/assets/empresas/kit-podologia/conjunto.webp', href: '/beauty#kit-podologia', price: '€100' },
    ],
    steps: [
      { title: 'Escolha o kit', text: 'Versões Master, Pro e Basic, em 20 cm (o Master também em 15 cm), conforme as suas aulas.' },
      { title: 'Personalize', text: 'Escolha as brocas demonstrativas (10 modelos) e acrescente o seu nome ou logótipo.' },
      { title: 'Use nas aulas', text: 'Peças leves e ampliadas, fáceis de mostrar à turma e à câmara.' },
    ],
    faq: [
      { q: 'Para quem é o Kit Nail Instrutor?', a: 'Para formadoras, nail designers e escolas de manicure que querem mostrar formatos, posicionamento e movimentos com peças grandes e fáceis de ver.' },
      { q: 'Que brocas demonstrativas posso escolher?', a: 'Há 10 modelos, como a chama diamantada, a cilíndrica, a bola, a cónica de corte ou o mandril com lixa tubular. Pode acrescentar brocas extra por €7 cada.' },
      { q: 'Posso pôr o meu nome ou logótipo no kit?', a: 'Sim, a personalização com nome ou logótipo custa €10.' },
      BASE_FAQ.prazo,
      BASE_FAQ.envio,
    ],
    cta: { label: 'Ver os kits Beauty & Formação', href: '/beauty' },
    whatsappText: 'Olá! Gostaria de saber mais sobre o material didático 3D para formação de unhas.',
  },
]
