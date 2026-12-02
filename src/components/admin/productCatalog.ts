// Produtos para sugerir no "Novo pedido": a tabela `products` do banco (espelho do site);
// se ainda estiver vazia, usa a lista do código (src/data/catalog.ts).
import { siteProducts } from '../../data/catalog'

export type CatalogEntry = { productId: string; name: string; price: number; img?: string }

export const CODE_CATALOG: CatalogEntry[] = siteProducts()
  .filter(p => p.category !== 'Destaques (antigos)')
  .map(p => ({ productId: p.id, name: p.name, price: p.price, img: p.img }))
