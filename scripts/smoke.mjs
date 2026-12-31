/** Rauchtest gegen die laufende App: Benachrichtigung anmelden, Meldung aus dem Zug, Live-Karte, Ideen. Aufruf: node scripts/smoke.mjs */
import { createECDH, randomBytes } from 'node:crypto'
const B = process.env.TARGET ?? 'https://railmatrix.vercel.app'
const post = async (p, b, h = { 'Content-Type': 'application/json' }) => { const r = await fetch(B + p, { method: 'POST', headers: h, body: JSON.stringify(b) }); return [r.status, JSON.stringify(await r.json().catch(() => null)).slice(0, 160)] }
const get = async (p) => { const r = await fetch(B + p); return [r.status, await r.json().catch(() => null)] }
const e = createECDH('prime256v1'); e.generateKeys()
const sub = { endpoint: 'https://fcm.googleapis.com/fcm/send/railmatrix-smoke-test', keys: { p256dh: e.getPublicKey('base64url'), auth: randomBytes(16).toString('base64url') } }
const key = await post('/api/push', { op: 'key' }); console.log('key', key[0], key[1].length)
console.log('fremder Host', ...await post('/api/push', { op: 'watch', sub: { ...sub, endpoint: 'https://example.com/x' }, tripId: 'x', ab: 'a', an: 'b', name: 'n', url: '/#/live' }))
console.log('falscher Typ', ...await post('/api/push', { op: 'key' }, { 'Content-Type': 'text/plain' }))
const [, b] = await get('/api/board?station=stop:48.18510,16.37780&name=Wien%20Hbf&at=48.1851,16.3778&modes=fast,long&lang=de')
const soon = b.rows.filter((r) => { const m = (Date.parse(r.at.live ?? r.at.plan) - Date.now()) / 60000; return m > 3 && m < 60 && !r.cancelled })
console.log(soon.map((r) => `${r.at.plan.slice(11, 16)} ${r.line.name} > ${r.direction} Gl ${r.track ?? r.planTrack} live=${r.live}`).join(' | '))
const row = soon[0]
const [s, x] = await get('/api/trip?id=' + encodeURIComponent(row.tripId) + '&lang=de')
const calls = x.trip.calls; const ab = calls.find((c) => /^Wien Hbf|^Wien Hauptbahnhof/i.test(c.name)) ?? calls[0]; const an = calls.at(-1)
console.log('trip', s, ab.name, an.name)
const t = Date.now(); const [ls, l] = await get(`/api/live?id=${encodeURIComponent(row.tripId)}&ab=${encodeURIComponent(ab.name)}&an=${encodeURIComponent(an.name)}&lang=de`); console.log('live', ls, Date.now() - t, 'ms', JSON.stringify(l).slice(0, 700))
console.log('watch', ...await post('/api/push', { op: 'watch', sub, tripId: row.tripId, ab: ab.name, an: an.name, name: row.line.name, lang: 'de', url: '/#/live?zug=x', steady: true }))
const day = new Date().toISOString().slice(0, 10).replace(/-/g, '')
console.log('crowd', ...await post('/api/crowd', { trip: day + '_rauchtest', level: 2, coach: '21', sector: 'B', to: 'Villach Hbf' }))
console.log('crowd lesen', JSON.stringify(await get('/api/crowd?id=' + day + '_rauchtest')))
const i = await get('/api/ideas?at=50.8357,4.3365&name=Bruxelles-Midi&minutes=240&to=48.8809,2.3553&toName=Paris&pass=1&lang=de'); console.log('ideen', i[0], JSON.stringify(i[1]?.ideas?.map((k) => [k.name, k.minutes, k.trains, k.onward, k.extra]) ?? i[1]))
