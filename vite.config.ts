import react from '@vitejs/plugin-react'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { defineConfig, type Plugin } from 'vite'

/** Lokal beantwortet derselbe Code die Anfragen wie auf Vercel. */
function api(): Plugin {
  const attach = (server: { middlewares: { use(fn: (req: IncomingMessage, res: ServerResponse, next: () => void) => void): void } }) => {
    server.middlewares.use((req, res, next) => {
      if (!req.url?.startsWith('/api/')) return next()
      import('./server/node.ts').then((m) => m.default(req, res), next)
    })
  }
  return { name: 'railmatrix-api', configureServer: attach, configurePreviewServer: attach }
}

export default defineConfig({
  plugins: [react(), api()],
  build: { target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 700 },
  server: { port: 5173, host: '127.0.0.1' },
  preview: { port: 4173, host: '127.0.0.1' },
})
