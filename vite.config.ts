import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { buildCatalog } from './scripts/catalog'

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

export default defineConfig({
  plugins: [react(), catalogPlugin()],
  publicDir: 'public',
})
