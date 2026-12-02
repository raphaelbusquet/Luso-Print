// Peso de envio de cada produto, em GRAMAS, já com a caixa/embalagem.
// O checkout soma o peso do cesto e escolhe a linha da tabela de portes CTT (até 1 kg, até 2 kg…).
// Valores estimados — corrijam com o peso real da encomenda embalada quando pesarem.
//
// Os CTT cobram pelo maior entre o peso real e o peso volumétrico (comprimento × largura × altura),
// por isso peças grandes e leves devem levar o peso da caixa em que vão.

// Padrão por universo (categoria da loja), quando o produto não está na lista de exceções.
export const WEIGHT_BY_UNIVERSO_G: Record<string, number> = {
  bebes: 350,
  cozinha: 500,
  mamaes: 400,
  deco: 600,
  sala: 450,
  escrit: 400,
  organiz: 450,
  quarto: 400,
  pets: 500,
}

// Peso de qualquer artigo sem peso definido (personalizados, novidades…).
export const DEFAULT_WEIGHT_G = 400

// Exceções por id do produto.
export const WEIGHT_BY_PRODUCT_G: Record<string, number> = {
  // pesados / volumosos
  'cozinha-mini-adega': 1200,
  'deco-mini-adega-vertice': 1200,
  'mini-adega': 1200,
  'cozinha-boleira-geometrica': 800,
  'cozinha-boleira-torre': 800,
  'boleira-geometric': 800,
  'deco-candeeiro-fluxo': 900,
  'arco': 1000,
  'bebes-porta-maternidade': 600,
  'criancas-quadro-dino': 600,
  'criancas-quadro-fazendinha': 600,
  'criancas-quadro-flores-vintage': 600,
  'quadro-dino': 600,
  'criancas-kit-flores-cute': 500,
  'quarto-aparador-cabana': 600,
  // pequenos
  'cozinha-apoio-talheres': 250,
  'cozinha-suporte-vinho': 300,
  'criancas-cortador-patrulha': 150,
  'brinq-cubo-sensorial': 200,
  'brinq-dino-articulado': 150,
  'brinq-lagartixa': 150,
  'brinq-plaquinhas-abelhas': 200,
  'brinq-plaquinhas-patrol': 200,
  'escrit-porta-can-no': 250,
  'escrit-porta-treco-basic': 250,
  'escrit-suporte-telemovel': 200,
  'organiz-cintos': 300,
  'quarto-oculos-elefante': 250,
  // Beauty & Formação
  'kit-3d-standard': 500,
  'kit-pedi-instrutor': 500,
  'kit-podologia': 600,
  'organizador-atendimento-f1': 250,
  'kit-nail-broca-extra': 20,
  'kit-nail-personalizacao': 1, // não pesa (0 contaria como "sem peso")
  // quadros de pets: base + cada busto
  'pets-quadro-busto-1': 450,
  'pets-quadro-busto-2': 550,
  'pets-quadro-busto-3': 650,
  'pets-quadro-busto-4': 750,
}
