/* App-Hülle offline, Fahrplandaten immer frisch. Ohne Netz gibt es den letzten Stand, als solchen gekennzeichnet. */
// Beide Werte setzt der Build ein. Eine neue Version räumt die alte Hülle ab.
const VERSION = '__VERSION__'
const ASSETS = [/* __ASSETS__ */]
const SHELL = `rm-shell-${VERSION}`
const DATA = 'rm-data-v2'
self.addEventListener('install', (e) => {
  const all = ['/', '/icon.svg', '/manifest.webmanifest', '/geo/base.json', ...ASSETS].map((u) => new Request(u, { cache: 'reload' }))
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(all)).then(() => self.skipWaiting()))
})
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== SHELL && k !== DATA).map((k) => caches.delete(k)))).then(() => self.clients.claim()))
})
const trim = async (name, max) => {
  const c = await caches.open(name)
  const keys = await c.keys()
  await Promise.all(keys.slice(0, Math.max(0, keys.length - max)).map((k) => c.delete(k)))
}
/** Die App muss wissen, dass das keine frische Antwort ist. */
const old = async (r) => new Response(await r.blob(), { status: 200, headers: { 'Content-Type': 'application/json', 'X-Old': '1' } })
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== location.origin) return
  if (url.pathname.startsWith('/api/')) {
    if (/^\/api\/(trains|sources|coverage)$/.test(url.pathname)) return
    e.respondWith(
      fetch(e.request).then((r) => {
        if (r.ok) {
          const copy = r.clone()
          e.waitUntil(caches.open(DATA).then((c) => c.put(e.request, copy)).then(() => trim(DATA, 60)))
        }
        return r
      }).catch(async (err) => {
        const hit = await caches.match(e.request)
        if (hit) return old(hit)
        throw err
      }),
    )
    return
  }
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request).then((r) => (r.status >= 500 ? caches.match('/').then((hit) => hit ?? r) : r)).catch(() => caches.match('/')))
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

/* ---------- Benachrichtigungen ---------- */
self.addEventListener('push', (e) => {
  let n = {}
  try { n = e.data?.json() ?? {} } catch { /* leer */ }
  if (!n.title) n = { title: 'RailMatrix', body: '', tag: 'info', url: '/' }
  e.waitUntil(self.registration.showNotification(n.title, {
    body: typeof n.progress === 'number' ? `${bar(n.progress)}\n${n.body}` : n.body,
    tag: n.tag, renotify: !n.quiet && !!n.tag, silent: !!n.quiet, icon: '/icon-192.png', badge: '/badge.png', data: { url: n.url }, requireInteraction: !!n.quiet,
  }))
})
/** Fortschritt aus Zeichen, denn eine echte Leiste gibt es in Web-Benachrichtigungen nicht */
const bar = (p) => { const n = Math.max(0, Math.min(14, Math.round((p / 100) * 14))); return `${'━'.repeat(n)}●${'┄'.repeat(14 - n)} ${p} %` }
self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  const url = new URL(e.notification.data?.url ?? '/', self.location.origin)
  // Nur in die eigene App
  if (url.origin !== self.location.origin) return
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (list) => {
    const open = list.find((c) => new URL(c.url).origin === url.origin)
    if (!open) return self.clients.openWindow(url.href)
    await open.focus()
    return open.navigate ? open.navigate(url.href).catch(() => undefined) : undefined
  }))
})
