/* App-Hülle offline, Fahrplandaten immer frisch. Ohne Netz gibt es den letzten Stand. */
const SHELL = 'rm-shell-v1'
const DATA = 'rm-data-v1'
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(['/', '/icon.svg', '/manifest.webmanifest', '/geo/base.json'])).then(() => self.skipWaiting()))
})
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== SHELL && k !== DATA).map((k) => caches.delete(k)))).then(() => self.clients.claim()))
})
const trim = async (name, max) => {
  const c = await caches.open(name)
  const keys = await c.keys()
  await Promise.all(keys.slice(0, Math.max(0, keys.length - max)).map((k) => c.delete(k)))
}
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== location.origin) return
  if (url.pathname.startsWith('/api/')) {
    if (url.pathname === '/api/trains' || url.pathname === '/api/sources') return
    e.respondWith(
      fetch(e.request).then((r) => {
        if (r.ok) {
          const copy = r.clone()
          e.waitUntil(caches.open(DATA).then((c) => c.put(e.request, copy)).then(() => trim(DATA, 60)))
        }
        return r
      }).catch(async () => (await caches.match(e.request)) ?? Response.json({ error: 'upstream', message: 'offline' }, { status: 503 })),
    )
    return
  }
  if (e.request.mode === 'navigate') {
    e.respondWith(
      fetch(e.request).then((r) => {
        const copy = r.clone()
        e.waitUntil(caches.open(SHELL).then((c) => c.put('/', copy)))
        return r
      }).catch(() => caches.match('/')),
    )
    return
  }
  if (/^\/(assets|geo)\/|\.(png|svg|webmanifest)$/.test(url.pathname)) {
    e.respondWith(
      caches.match(e.request).then((hit) => hit ?? fetch(e.request).then((r) => {
        if (r.ok) {
          const copy = r.clone()
          e.waitUntil(caches.open(SHELL).then((c) => c.put(e.request, copy)))
        }
        return r
      })),
    )
  }
})
