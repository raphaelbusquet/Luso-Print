import { translate as t } from '../i18n/translate'
export const BUSINESS_SOLUTIONS = [
  { id: 'kit-nail-instrutor', tag: 'PERSONALIZÁVEL' as const, title: 'Kit Nail Instrutor', image: '/assets/empresas/IMG_3584-kit-nail-fundo-infinito.png', description: 'Um recurso visual para formadoras, nail designers e profissionais de unhas que querem tornar as suas aulas mais claras e demonstrativas.\n\nProduzido em impressão 3D, o kit reúne um dedo com unha de encaixe, unhas em diferentes formatos, brocas demonstrativas e lixas, de acordo com a versão escolhida. As peças ampliadas ajudam a mostrar detalhes dos formatos, do posicionamento e dos movimentos durante as explicações, facilitando a visualização pelas alunas.\n\nTemos 10 modelos de brocas demonstrativas à escolha, com possibilidade de adicionar brocas extras por €7 cada. Personalize também o kit com o seu nome ou logótipo por mais €10. Disponível em 20 cm e 15 cm. Ideal para demonstrações em aulas presenciais, gravação de cursos e criação de conteúdo educativo.' },
  {
    id: 'kit-3d-standard',
    tag: 'LANÇAMENTO' as const,
    title: 'Kit 3D Padrão Standard — Côncavo e Convexo',
    price: 84,
    promotionalPrice: 68,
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
  { id: 'kit-pedi-instrutor', title: 'Kit Pedi Instrutor', price: 70, image: '/assets/empresas/kit-pedi-capa.png', images: ['/assets/empresas/kit-pedi-capa.png', '/assets/empresas/kit-pedi-conjunto.png', '/assets/empresas/kit-pedi-conjunto-perspetiva.png', '/assets/empresas/kit-pedi-dedo-pedi.png', '/assets/empresas/kit-pedi-dedo-detalhe.png', '/assets/empresas/kit-pedi-brocas.png', '/assets/empresas/kit-pedi-lixas.png', '/assets/empresas/kit-pedi-comparacao.png'], description: 'Desenvolvido para pedicures e podólogas, o Kit Pedi Instrutor torna as demonstrações nas formações mais claras para as alunas e facilita a explicação dos procedimentos aos clientes durante o atendimento.\n\nO kit inclui um dedo 3D com um modelo de unha, cinco modelos de brocas demonstrativas com suporte e dois tipos de lixa. Atualmente, acompanha um tipo de unha; estão previstos mais dois modelos para lançamento futuro.\n\nMaterial didático demonstrativo. As brocas e lixas não substituem ferramentas de uso profissional.' },
  {
    id: 'kit-podologia',
    tag: 'LANÇAMENTO' as const,
    title: 'Kit Podologia — Doenças Fúngicas',
    price: 100,
    image: '/assets/empresas/kit-podologia/conjunto.webp',
    images: ['/assets/empresas/kit-podologia/conjunto.webp', '/assets/empresas/kit-podologia/detalhe.webp'],
    description: 'Kit didático com seis modelos 3D de dedos do pé. Cada peça representa uma alteração diferente da unha associada a doenças fúngicas, para comparação visual em aulas e demonstrações de podologia.',
  },
  { id: 'organizador-atendimento-f1', tag: 'PERSONALIZÁVEL' as const, title: 'Organizador de atendimento (molde F1)', price: 15, image: '/assets/empresas/organizador-f1-galeria-01.webp', images: ['/assets/empresas/organizador-f1-galeria-01.webp', '/assets/empresas/organizador-atendimento-f1-areia-1.png', '/assets/empresas/organizador-f1-galeria-02.webp', '/assets/empresas/organizador-f1-galeria-03.webp', '/assets/empresas/organizador-f1-galeria-04.webp', '/assets/empresas/organizador-f1-galeria-05.webp', '/assets/empresas/organizador-f1-galeria-06.webp'], description: 'Organizador de bancada para manter os moldes F1, o pote de gel e o pincel organizados e à mão durante o atendimento.' },
  { id: 'mini-mic', title: 'Mini Mic', price: 10, image: '/assets/empresas/mini-mic-capa.jpeg', images: ['/assets/empresas/mini-mic-capa.jpeg', '/assets/empresas/mini-mic-personalizado.png'], description: 'A sua marca em cada conteúdo. O Mini Mic é um acessório em formato de minimicrofone, personalizado com o logótipo da sua empresa, para encaixar o seu microfone Hollyland ou DJI. Além de dar um toque cuidado e profissional ao visual dos seus vídeos, coloca a sua marca em destaque enquanto comunica com o público — criando conteúdo e dando visibilidade à sua empresa ao mesmo tempo. O encaixe é definido de acordo com a marca e o modelo do seu microfone.' },
  { id: 'brindes', title: 'Brindes personalizados', image: '/assets/empresas/brindes.svg', description: 'Pequenos gestos que levam a sua marca mais longe. Peças para oferecer a clientes, equipas e parceiros, adaptadas à identidade da sua empresa.' },
  { id: 'chaveiros', title: 'Chaveiros multifuncionais', image: '/assets/empresas/chaveiros-personalizados-lilas.webp', description: 'A sua marca presente no dia a dia. Chaveiros que combinam identidade e utilidade, com formatos e funções a definir para cada projeto.' },
  { id: 'placas-nfc', title: 'Placas NFC', price: 35, image: '/assets/empresas/placa-luso-nfc-atual-1.png', images: ['/assets/empresas/placa-luso-nfc-atual-1.png', '/assets/empresas/placa-luso-nfc-atual-2.png'], description: 'Uma ligação simples entre a sua marca e os seus clientes. Por €35, personalize a placa com até quatro redes sociais à sua escolha. Todas as ligações incluem tecnologia NFC, para aceder com um toque de telemóvel compatível. Se preferir, pode optar por QR Code em vez de NFC. Uma peça à medida da sua empresa, ideal para o balcão, a receção ou os seus eventos.' },
  { id: 'logomarca-nfc', title: 'Logomarca com NFC', image: '/assets/empresas/logomarca-nfc.svg', description: 'A identidade da sua empresa ganha forma e novas ligações. Uma peça com a sua logomarca e tecnologia NFC, pensada para o balcão, a receção ou os seus eventos.' },
]

export const businessContact = (solution: string) => `https://wa.me/351928419522?text=${encodeURIComponent(`${t("Olá! Gostaria de saber mais sobre")} ${t(solution)} ${t("para a minha empresa.")}`)}`
