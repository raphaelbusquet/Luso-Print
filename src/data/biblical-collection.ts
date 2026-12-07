const PHOTO_FOLDER = '/assets/products/colecao-biblica'

const scenes = [
  {
    id: 'anuncio-do-nascimento',
    title: 'O Anjo Anuncia o Nascimento de Jesus',
    reference: 'Lucas 2, 8–14',
    alt: 'Escultura em 3D com um anjo e o Menino Jesus na manjedoura',
    description: 'Uma peça em 3D inspirada na boa notícia que o anjo levou aos pastores em Belém: Jesus tinha nascido. A composição reúne o anjo e o Menino na manjedoura.',
    photoPosition: 'center 72%',
  },
  {
    id: 'menino-jesus-na-manjedoura',
    title: 'Menino Jesus na Manjedoura',
    reference: 'Lucas 2, 6–7',
    alt: 'Menino Jesus deitado numa manjedoura sob uma estrela',
    description: 'O Menino Jesus repousa numa manjedoura sob uma estrela. A peça recorda a simplicidade do nascimento em Belém, onde Maria envolveu o bebé em panos e o deitou na manjedoura.',
  },
  {
    id: 'cinco-paes-e-dois-peixes',
    title: 'Cinco Pães e Dois Peixes',
    reference: 'Mateus 14, 13–21',
    alt: 'Escultura com cinco pães empilhados entre dois peixes',
    description: 'Cinco pães e dois peixes compõem a escultura que recorda o milagre da multiplicação. Jesus abençoa e reparte o alimento, e a multidão come até ficar satisfeita.',
  },
  {
    id: 'jesus-caminha-sobre-as-aguas',
    title: 'Jesus Caminha sobre as Águas',
    reference: 'Mateus 14, 22–33',
    alt: 'Escultura de Jesus de pé sobre as ondas',
    description: 'Jesus atravessa as águas agitadas para se aproximar dos discípulos. A figura sobre as ondas recorda o convite à confiança quando o medo toma conta.',
  },
  {
    id: 'o-toque-de-fe',
    title: 'O Toque de Fé',
    reference: 'Marcos 5, 25–34',
    alt: 'Mulher ajoelhada junto ao manto de Jesus, rodeada por outras figuras',
    description: 'Uma mulher ajoelha-se junto ao manto de Jesus em meio à multidão. A composição é inspirada na mulher que tocou nas suas vestes com fé e encontrou cura.',
  },
  {
    id: 'maos-que-confortam-e-curam',
    title: 'Mãos que Confortam e Curam',
    reference: 'Lucas 13, 10–13',
    alt: 'Jesus inclina-se e estende as mãos a uma mulher ajoelhada',
    description: 'O gesto de Jesus ao acolher uma mulher ajoelhada evoca a cura da mulher encurvada. A peça interpreta livremente a passagem em que Jesus lhe impõe as mãos e ela volta a endireitar-se.',
  },
  {
    id: 'o-leao-e-o-cordeiro',
    title: 'O Leão e o Cordeiro',
    reference: 'Apocalipse 5, 5–6',
    alt: 'Busto de um leão junto de um cordeiro',
    description: 'O leão e o cordeiro aparecem lado a lado numa leitura simbólica da visão do Apocalipse. O Leão da tribo de Judá e o Cordeiro são imagens de Cristo que evocam vitória e sacrifício.',
  },
  {
    id: 'o-cordao-de-tres-fios',
    title: 'O Cordão de Três Fios',
    reference: 'Eclesiastes 4, 12',
    alt: 'Três fios entrelaçados num nó em forma de infinito',
    description: 'Três fios entrelaçam-se num nó em forma de infinito. A escultura traduz a imagem bíblica do cordão de três fios como sinal da força que nasce da união.',
  },
  {
    id: 'arvores-da-alegria',
    title: 'Árvores da Alegria',
    reference: 'Isaías 55, 12–13',
    alt: 'Trio de árvores esculpidas em creme e tons de verde',
    description: 'Três árvores em tons naturais evocam a alegria da criação na linguagem poética de Isaías, que descreve as árvores do campo a bater palmas.',
  },
]

export const BIBLICAL_PIECES = scenes.map(scene => ({
  ...scene,
  image: `${PHOTO_FOLDER}/${scene.id}.webp`,
}))
