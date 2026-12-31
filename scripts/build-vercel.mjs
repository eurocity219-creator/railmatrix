/** Legt das Ergebnis im Format der Build Output API ab: statische App plus eine Funktion für /api. */
import { createHash } from 'node:crypto'
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

const root = fileURLToPath(new URL('..', import.meta.url))
// APP=split baut das eigenständige Stückel-Werkzeug mit derselben Schnittstelle
const dist = join(root, process.env.APP === 'split' ? 'dist-split' : 'dist')
const out = join(root, '.vercel/output')
const fn = join(out, 'functions/api.func')
rmSync(out, { recursive: true, force: true })
mkdirSync(fn, { recursive: true })
cpSync(dist, join(out, 'static'), { recursive: true })
await build({ entryPoints: [join(root, 'server/node.ts')], bundle: true, minify: true, platform: 'node', format: 'esm', target: 'node22', banner: { js: "import{createRequire as __cr}from'node:module';const require=__cr(import.meta.url);" }, outfile: join(fn, 'index.mjs') })
const json = (path, data) => writeFileSync(path, JSON.stringify(data, null, 2))
json(join(fn, '.vc-config.json'), { runtime: 'nodejs22.x', handler: 'index.mjs', launcherType: 'Nodejs', shouldAddHelpers: false, maxDuration: 30, regions: ['fra1'] })
// Zweite Funktion: prüft Fahrten mit Benachrichtigung. Nur die Warteschlange kann sie aufrufen, sie hat keine Adresse.
if (process.env.APP !== 'split') {
  const watch = join(out, 'functions/watch.func')
  mkdirSync(watch, { recursive: true })
  await build({ entryPoints: [join(root, 'server/watch.ts')], bundle: true, minify: true, platform: 'node', format: 'esm', target: 'node22', banner: { js: "import{createRequire as __cr}from'node:module';const require=__cr(import.meta.url);" }, outfile: join(watch, 'index.mjs') })
  json(join(watch, '.vc-config.json'), {
    // Der Empfänger braucht den gelesenen Inhalt und res.status, deshalb hier mit den Helfern von Vercel
    runtime: 'nodejs22.x', handler: 'index.mjs', launcherType: 'Nodejs', shouldAddHelpers: true, maxDuration: 60, regions: ['fra1'],
    experimentalTriggers: [{ type: 'queue/v2beta', topic: 'fahrten', consumer: 'watch', retryAfterSeconds: 60 }],
  })
}
// Nur das eine eingebettete Skript darf laufen, erkannt an seinem Fingerabdruck
const inline = [...readFileSync(join(dist, 'index.html'), 'utf8').matchAll(/<script>([\s\S]*?)<\/script>/g)].map(([, code]) => `'sha256-${createHash('sha256').update(code).digest('base64')}'`).join(' ')
// Kartendaten und Luftbilder kommen direkt von diesen offenen Diensten
const TILES = 'https://tiles.openfreemap.org https://s3.amazonaws.com https://tiles.maps.eox.at https://mapsneu.wien.gv.at https://wmts.geo.admin.ch'
const secure = {
  'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'X-Frame-Options': 'DENY',
  'Permissions-Policy': 'geolocation=(self), camera=(), microphone=()',
  'Content-Security-Policy': `default-src 'self'; script-src 'self' ${inline}; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://upload.wikimedia.org https://thumb.wikimedia.org ${TILES}; font-src 'self'; worker-src 'self' blob:; connect-src 'self' ${TILES}; frame-ancestors 'none'; base-uri 'none'; form-action 'self'`,
}
json(join(out, 'config.json'), {
  version: 3,
  routes: [
    { src: '/(.*)', headers: secure, continue: true },
    { src: '/assets/(.*)', headers: { 'Cache-Control': 'public, max-age=31536000, immutable' }, continue: true },
    { src: '/geo/(.*)', headers: { 'Cache-Control': 'public, max-age=86400, stale-while-revalidate=604800' }, continue: true },
    { src: '/(icon.svg|manifest.webmanifest|.*\\.png)', headers: { 'Cache-Control': 'public, max-age=3600' }, continue: true },
    { src: '/sw.js', headers: { 'Cache-Control': 'no-cache' }, continue: true },
    { src: '^/api/.*$', dest: '/api' },
    { handle: 'filesystem' },
    { src: '/(.*)', dest: '/index.html' },
  ],
})
console.log('Bereit für Vercel:', out)
