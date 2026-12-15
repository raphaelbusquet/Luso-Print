import path from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { buildCatalog } from './scripts/catalog'
import { writeSeoFiles } from './scripts/seo'

// Publica /catalog.json (preços e promoção) para o checkout conferir no servidor.
function catalogPlugin(): Plugin {
  return {
    name: 'lusoprint-catalog',
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'catalog.json', source: JSON.stringify(buildCatalog()) })
    },
    configureServer(server) {
      server.middlewares.use('/catalog.json', (_req, res) => {
        res.setHeader('Content-Type', 'application/json')
        res.end(JSON.stringify(buildCatalog()))
      })
    },
  }
}

// HTML de cada página pública com o <head> certo, sitemap.xml, robots.txt e 404.html (scripts/seo.ts).
function seoPlugin(): Plugin {
  let outDir = 'dist'
  return {
    name: 'lusoprint-seo',
    apply: 'build',
    configResolved(config) { outDir = path.resolve(config.root, config.build.outDir) },
    closeBundle() { writeSeoFiles(outDir) },
  }
}

export default defineConfig({
  plugins: [react(), catalogPlugin(), seoPlugin()],
  publicDir: 'public',
})
