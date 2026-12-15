import { useEffect, useSyncExternalStore } from 'react'
import { useLocation } from 'react-router-dom'
import { getLanguage, subscribeLanguage, translate } from '../i18n/translate'
import { DEFAULT_IMAGE, SITE_NAME, absoluteUrl, metaForPath } from './meta'

const FALLBACK_TITLE = 'Lusoprint — Dê forma à sua imaginação'

function setMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`)
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attr, key)
    document.head.appendChild(el)
  }
  el.content = content
}

function setCanonical(href: string | null) {
  let el = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
  if (!href) { el?.remove(); return }
  if (!el) {
    el = document.createElement('link')
    el.rel = 'canonical'
    document.head.appendChild(el)
  }
  el.href = href
}

// Mantém título, descrição, canonical e Open Graph iguais aos que o build escreve no HTML de cada rota
// (src/seo/meta.ts), também depois de navegar dentro do site ou de mudar de língua.
export function RouteSeo() {
  const { pathname } = useLocation()
  const language = useSyncExternalStore(subscribeLanguage, getLanguage)

  useEffect(() => {
    const meta = metaForPath(pathname)
    const title = translate(meta?.title ?? FALLBACK_TITLE)
    document.title = title
    setMeta('property', 'og:title', title)
    setMeta('property', 'og:site_name', SITE_NAME)
    if (meta) {
      const description = translate(meta.description)
      setMeta('name', 'description', description)
      setMeta('property', 'og:description', description)
      setMeta('property', 'og:url', absoluteUrl(meta.path))
      setMeta('property', 'og:image', absoluteUrl(meta.image ?? DEFAULT_IMAGE))
    }
    setCanonical(meta ? absoluteUrl(meta.path) : null)
  }, [pathname, language])

  return null
}
