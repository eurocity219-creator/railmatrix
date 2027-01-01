import react from '@vitejs/plugin-react'
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { join, resolve } from 'node:path'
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

/** Trägt die fertigen Dateien in den Service Worker ein, damit die App nach dem ersten Besuch auch offline startet. */
function offline(): Plugin {
  let dir = 'dist'
  return {
    name: 'railmatrix-offline', apply: 'build',
    configResolved(c) { dir = resolve(c.root, c.build.outDir) },
    closeBundle() {
      const sw = join(dir, 'sw.js')
      if (!existsSync(sw)) return
      // Der Demomodus wird erst geladen, wenn ihn jemand einschaltet
      const files = readdirSync(join(dir, 'assets')).filter((f) => (/\.(js|css)$/.test(f) && !/^BigMap|^maplibre/i.test(f)) || /sans(-condensed)?-latin(-ext)?-wght.*woff2$/.test(f)).map((f) => `/assets/${f}`).sort()
      const hash = createHash('sha256')
      for (const f of ['index.html', 'icon.svg', 'manifest.webmanifest', 'geo/base.json']) hash.update(readFileSync(join(dir, f)))
      const version = hash.update(files.join()).digest('hex').slice(0, 10)
      writeFileSync(sw, readFileSync(sw, 'utf8').replace('__VERSION__', version).replace('/* __ASSETS__ */', files.map((f) => `'${f}'`).join(', ')))
    },
  }
}

/** Fingerabdruck der Kartendateien. Ohne ihn zeigt ein Handy nach einem Update noch tagelang das alte Netz oder gar keines. */
const geo = createHash('sha256').update(readFileSync('public/geo/rail.json')).update(readFileSync('public/geo/stations.json')).digest('hex').slice(0, 10)

export default defineConfig({
  define: { 'import.meta.env.VITE_GEO': JSON.stringify(geo) },
  plugins: [react(), api(), offline()],
  build: { target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 1100, rolldownOptions: { output: { assetFileNames: (a) => (a.names[0]?.endsWith('.mjs') ? 'assets/[name]-[hash].js' : 'assets/[name]-[hash][extname]') } } },
  server: { port: 5173, host: '127.0.0.1' },
  preview: { port: 4173, host: '127.0.0.1' },
})
