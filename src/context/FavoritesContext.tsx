import { translate as t } from '../i18n/translate'
import { createContext, useContext, useState, useEffect, type ReactNode } from 'react'
import { BUSINESS_SOLUTIONS } from '../data/empresas'
import { useShopProducts } from '../lib/liveProducts'

type FavCtx = {
  isFav: (id: string) => boolean
  toggle: (id: string) => void
  favIds: string[]
  count: number
}

const FavoritesContext = createContext<FavCtx>(null!)

export function FavoritesProvider({ children }: { children: ReactNode }) {
  const [ids, setIds] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('lp-favs') ?? '[]') as string[]
    } catch { return [] }
  })

  // Só contam favoritos que ainda existem (inclui produtos novos criados no admin).
  const products = useShopProducts()
  const valid = ids.filter(id => products.some(p => p.id === id) || BUSINESS_SOLUTIONS.some(p => p.id === id))

  useEffect(() => {
    localStorage.setItem('lp-favs', JSON.stringify(ids))
  }, [ids])

  const toggle = (id: string) =>
    setIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id])

  return (
    <FavoritesContext.Provider value={{ isFav: id => valid.includes(id), toggle, favIds: valid, count: valid.length }}>
      {t(children)}
    </FavoritesContext.Provider>
  )
}

export const useFavorites = () => useContext(FavoritesContext)
