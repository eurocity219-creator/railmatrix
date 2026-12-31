/** Kleiner Server für den fertigen Stand: statische Dateien und /api, wie auf Vercel. */
import { createReadStream, existsSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join, normalize, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

const root = fileURLToPath(new URL('..', import.meta.url))
const port = Number(process.env.PORT ?? 4173)
const dist = resolve(root, process.env.DIST ?? 'dist')
await build({ entryPoints: [join(root, 'server/node.ts')], bundle: true, platform: 'node', format: 'esm', target: 'node22', banner: { js: "import{createRequire as __cr}from'node:module';const require=__cr(import.meta.url);" }, outfile: join(root, 'dist-server/index.mjs'), logLevel: 'warning' })
const { default: api } = await import(join(root, 'dist-server/index.mjs'))
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' }
createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname)
  if (path.startsWith('/api/')) return api(req, res)
  let file = join(dist, normalize(path))
  if (!existsSync(file) || statSync(file).isDirectory()) file = join(dist, 'index.html')
  res.setHeader('Content-Type', TYPES[extname(file)] ?? 'application/octet-stream')
  createReadStream(file).pipe(res)
}).listen(port, '127.0.0.1', () => console.log(`RailMatrix auf http://127.0.0.1:${port}`))
