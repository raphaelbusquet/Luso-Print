// Depois do build: escreve dist/<rota>/index.html com título, descrição, canonical, Open Graph e dados
// estruturados de cada página pública (src/seo/meta.ts), mais sitemap.xml, robots.txt e 404.html.
// A Vercel serve estes ficheiros antes das rewrites do vercel.json, por isso o Google recebe logo o <head> certo.
import fs from 'node:fs'
import path from 'node:path'
import {
  DEFAULT_IMAGE, SITE_NAME, SITE_URL, absoluteUrl, staticPages, type PageMeta,
} from '../src/seo/meta'

// Áreas privadas: fora do índice (o vercel.json manda também X-Robots-Tag: noindex).
const PRIVATE_PATHS = ['/admin', '/checkout', '/perfil', '/encomenda/', '/filamentos']

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

function headFor(page: PageMeta): string {
  const url = absoluteUrl(page.path)
  const image = absoluteUrl(page.image ?? DEFAULT_IMAGE)
  const tags = [
    `<title>${escapeHtml(page.title)}</title>`,
    `<meta name="description" content="${escapeHtml(page.description)}" />`,
    `<link rel="canonical" href="${url}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="${SITE_NAME}" />`,
    `<meta property="og:locale" content="pt_PT" />`,
    `<meta property="og:title" content="${escapeHtml(page.title)}" />`,
    `<meta property="og:description" content="${escapeHtml(page.description)}" />`,
    `<meta property="og:url" content="${url}" />`,
    `<meta property="og:image" content="${image}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
  ]
  if (page.jsonLd) {
    const json = JSON.stringify(page.jsonLd).replace(/</g, '\\u003c')
    tags.push(`<script type="application/ld+json" id="seo-jsonld">${json}</script>`)
  }
  return tags.join('\n    ')
}

function withHead(template: string, head: string): string {
  if (!/<title>[\s\S]*?<\/title>/.test(template)) throw new Error('index.html sem <title>')
  return template
    .replace(/\n\s*<meta name="description"[^>]*>/, '') // a descrição genérica do index.html dá lugar à da página
    .replace(/<title>[\s\S]*?<\/title>/, head)
}

function sitemap(pages: PageMeta[]): string {
  const today = new Date().toISOString().slice(0, 10)
  const urls = pages.map(p => [
    '  <url>',
    `    <loc>${escapeHtml(absoluteUrl(p.path))}</loc>`,
    `    <lastmod>${today}</lastmod>`,
    `    <priority>${(p.priority ?? 0.5).toFixed(1)}</priority>`,
    '  </url>',
  ].join('\n'))
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`
}

function robots(): string {
  return [
    'User-agent: *',
    'Allow: /',
    ...PRIVATE_PATHS.map(p => `Disallow: ${p}`),
    '',
    `Sitemap: ${SITE_URL}/sitemap.xml`,
    '',
  ].join('\n')
}

export function writeSeoFiles(distDir: string) {
  const template = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8')
  const pages = staticPages()

  // Base das rotas sem ficheiro próprio (vercel.json reescreve-as para aqui): sem canonical,
  // para não apontarem todas para a página inicial.
  fs.writeFileSync(path.join(distDir, 'app.html'), template)

  const seen = new Set<string>()
  for (const page of pages) {
    if (seen.has(page.path)) throw new Error(`SEO: rota repetida ${page.path}`)
    seen.add(page.path)
    const file = page.path === '/'
      ? path.join(distDir, 'index.html')
      : path.join(distDir, page.path.slice(1), 'index.html')
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, withHead(template, headFor(page)))
  }

  // Página de erro: a Vercel serve-a com estado 404; o React mostra "Página não encontrada".
  const notFound = withHead(template, [
    `<title>Página não encontrada | ${SITE_NAME}</title>`,
    '<meta name="robots" content="noindex" />',
  ].join('\n    '))
  fs.writeFileSync(path.join(distDir, '404.html'), notFound)

  fs.writeFileSync(path.join(distDir, 'sitemap.xml'), sitemap(pages))
  fs.writeFileSync(path.join(distDir, 'robots.txt'), robots())
}
