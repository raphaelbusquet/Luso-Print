import { useEffect, useSyncExternalStore, type ReactNode } from 'react'
import { getLanguage, subscribeLanguage } from './translate'

export function LanguageRoot({ children }: { children: ReactNode }) {
  const language = useSyncExternalStore(subscribeLanguage, getLanguage)
  useEffect(() => {
    document.documentElement.lang = language === 'pt' ? 'pt-PT' : language
    // Título e descrição de cada página: src/seo/RouteSeo.tsx.
  }, [language])
  // Remount display components when changing language. Persistent basket and favourites
  // are restored by their existing providers, without translating stored identifiers.
  return <div key={language} style={{ display: 'contents' }}>{children}</div>
}
