/**
 * Benachrichtigungen zu einer Fahrt: Gleis, Abfahrt, Ausfall, Einsteigen, Aussteigen.
 * Je Gerät und Fahrt liegt ein kleiner Zettel im Speicher. Eine Warteschlange weckt den Prüfer, je näher die Abfahrt, desto öfter.
 * Nach der Ankunft wird der Zettel gelöscht. Es gibt kein Profil und keine Liste, wer womit fährt.
 */
import { createHash, timingSafeEqual } from 'node:crypto'
import { generateVAPIDKeys, sendNotification } from 'web-push'
import { type LiveCard, liveCard } from '../shared/live.ts'
import { apnsReady, sendActivity } from './apns.ts'
import type { TripLeg } from '../shared/types.ts'
import { localTime } from './time.ts'

export interface Sub { endpoint: string; keys: { p256dh: string; auth: string } }
export interface Watch {
  v: 1; sub: Sub; lang: 'de' | 'en'
  tripId: string; ab: string; an: string; name: string
  /** Link in die App */
  url: string
  /** Android darf die laufende Anzeige still erneuern, am iPhone würde jede Meldung klingeln */
  steady?: boolean
  last?: Pick<LiveCard, 'phase' | 'dep' | 'depPlan' | 'arr' | 'arrPlan' | 'track'>
  /** Schon Gesagtes */
  told: string[]
  /** Nur die jüngste Runde zählt, ältere Weckrufe verfallen */
  round: number; fails: number; until: string
}
export interface Shelf { read<T>(key: string): Promise<T | undefined>; write(key: string, value: unknown, fresh?: boolean): Promise<void>; remove(key: string): Promise<void> }

const blob: Shelf = {
  async read(key) {
    const { get } = await import('@vercel/blob')
    const r = await get(key, { access: 'private', useCache: false })
    return r?.statusCode === 200 ? await new Response(r.stream).json() : undefined
  },
  async write(key, value, fresh) {
    const { put } = await import('@vercel/blob')
    await put(key, JSON.stringify(value), { access: 'private', allowOverwrite: !fresh, addRandomSuffix: false, contentType: 'application/json', cacheControlMaxAge: 60 })
  },
  async remove(key) {
    const { del } = await import('@vercel/blob')
    await del(key)
  },
}
export function memoryShelf(): Shelf {
  const m = new Map<string, string>()
  return { read: async (k) => (m.has(k) ? JSON.parse(m.get(k)!) : undefined), write: async (k, v) => void m.set(k, JSON.stringify(v)), remove: async (k) => void m.delete(k) }
}
const local = memoryShelf()
const shelf = () => (process.env.VERCEL ? blob : local)

interface Keys { publicKey: string; privateKey: string }
let keys: Promise<Keys> | undefined
/** Das Schlüsselpaar entsteht beim ersten Mal auf dem Server und verlässt ihn nie. Die Geräte bekommen nur den öffentlichen Teil. */
export function pushKeys(s: Shelf = shelf()): Promise<Keys> {
  return (keys ??= (async () => {
    const old = await s.read<Keys>('push/keys.json')
    if (old) return old
    const made = generateVAPIDKeys()
    // Gewinnt eine andere Instanz das Rennen, gilt deren Paar
    await s.write('push/keys.json', made, true).catch(() => undefined)
    return (await s.read<Keys>('push/keys.json')) ?? made
  })().catch((e) => { keys = undefined; throw e }))
}

/** Nur die bekannten Zustelldienste der Browser. Sonst ließe sich der Server auf fremde Adressen hetzen. */
const HOSTS = /^(fcm\.googleapis\.com|android\.googleapis\.com|[\w-]+\.push\.apple\.com|updates\.push\.services\.mozilla\.com|[\w.-]+\.push\.services\.mozilla\.com|[\w.-]+\.notify\.windows\.com)$/
export function goodSub(s: unknown): s is Sub {
  const x = s as Sub | undefined
  if (typeof x?.endpoint !== 'string' || x.endpoint.length > 1000 || !/^[\w-]{20,200}=*$/.test(x.keys?.p256dh ?? '') || !/^[\w-]{10,60}=*$/.test(x.keys?.auth ?? '')) return false
  try {
    const u = new URL(x.endpoint)
    return u.protocol === 'https:' && !u.port && HOSTS.test(u.hostname)
  } catch { return false }
}
export const watchId = (sub: Sub, tripId: string, ab: string) => createHash('sha256').update(`${sub.endpoint}|${tripId}|${ab}`).digest('hex').slice(0, 40)
const key = (id: string) => `push/w/${id}.json`

/* ---------- Was hat sich geändert? ---------- */

export interface Note { title: string; body: string; tag: string; url: string; /** ohne Ton, ersetzt die alte Anzeige */ quiet?: boolean; /** 0 bis 100 */ progress?: number; /** Nur für die Live Activity der iPhone-App */ card?: LiveCard }
type Say = Record<'track' | 'trackNew' | 'late' | 'ontime' | 'earlier' | 'gone' | 'soon' | 'board' | 'off' | 'arr' | 'left' | 'steady' | 'on' | 'onBody', (x: Record<string, string | number>) => string>
const DE: Say = {
  track: (x) => `Neues Gleis: ${x.b} statt ${x.a}`, trackNew: (x) => `Abfahrt auf Gleis ${x.b}`, late: (x) => `Neue Abfahrt: ${x.t} (+${x.n} min)`, ontime: (x) => `Wieder pünktlich: Abfahrt ${x.t}`, earlier: (x) => `Abfahrt doch früher: ${x.t} (+${x.n} min)`,
  gone: () => 'Dein Zug fällt aus', soon: (x) => `Abfahrt in ${x.n} min${x.g ? `, Gleis ${x.g}` : ''}`, board: (x) => `Jetzt einsteigen${x.g ? `: Gleis ${x.g}` : ''}`, off: (x) => `In ${x.n} min aussteigen: ${x.s}`, arr: (x) => `Neue Ankunft in ${x.s}: ${x.t} (${x.n})`,
  left: (x) => `${x.a} nach ${x.b}`, steady: (x) => `Noch ${x.t}, ${x.k} von ${x.m} km. Nächster Halt: ${x.s}`, on: () => 'Benachrichtigungen sind an', onBody: (x) => `Wir melden uns, wenn sich bei ${x.z} etwas ändert.`,
}
const EN: Say = {
  track: (x) => `Platform changed: ${x.b}, not ${x.a}`, trackNew: (x) => `Your train leaves from platform ${x.b}`, late: (x) => `New departure: ${x.t} (+${x.n} min)`, ontime: (x) => `Back on time: departs ${x.t}`, earlier: (x) => `Departing earlier than expected: ${x.t} (+${x.n} min)`,
  gone: () => 'Your train is cancelled', soon: (x) => `Departs in ${x.n} min${x.g ? `, platform ${x.g}` : ''}`, board: (x) => `Board now${x.g ? `: platform ${x.g}` : ''}`, off: (x) => `Get off in ${x.n} min: ${x.s}`, arr: (x) => `New arrival at ${x.s}: ${x.t} (${x.n})`,
  left: (x) => `${x.a} to ${x.b}`, steady: (x) => `${x.t} to go, ${x.k} of ${x.m} km. Next stop: ${x.s}`, on: () => 'Notifications are on', onBody: (x) => `We will tell you when something changes on ${x.z}.`,
}
const min = (a?: string, b?: string) => (a && b ? Math.round((Date.parse(a) - Date.parse(b)) / 60_000) : undefined)
const span = (n: number) => (n >= 60 ? `${Math.floor(n / 60)} h ${String(n % 60).padStart(2, '0')}` : `${n} min`)

/** Vergleicht den neuen Stand mit dem letzten und sagt nur, was jemand am Bahnsteig wissen muss. */
export function news(w: Watch, c: LiveCard, now: number): { notes: Note[]; told: string[] } {
  const say = w.lang === 'de' ? DE : EN
  const notes: Note[] = []
  const told = new Set(w.told)
  const once = (k: string) => !told.has(k) && !!told.add(k)
  const who = `${c.train}, ${say.left({ a: c.from, b: c.to })}`
  const add = (title: string, tag: string, body = who) => notes.push({ title, body, tag: `${tag}-${w.round}`, url: w.url })
  const dep = Date.parse(c.dep ?? c.depPlan ?? '')
  const arr = Date.parse(c.arr ?? c.arrPlan ?? '')
  const left = Math.ceil((dep - now) / 60_000)
  const clock = (t: string | undefined, tz?: string) => (t ? localTime(Date.parse(t), tz ?? 'Europe/Vienna') : '')
  if (c.phase === 'cancelled') {
    if (once('gone')) add(say.gone({}), 'gone')
    return { notes, told: [...told] }
  }
  const old = w.last
  const waiting = left > 0
  if (waiting && old) {
    if (old.track && c.track && old.track !== c.track) add(say.track({ a: old.track, b: c.track }), 'track')
    else if (!old.track && c.track && left <= 180) add(say.trackNew({ b: c.track }), 'track')
    const was = min(old.dep, old.depPlan) ?? 0
    const is = min(c.dep, c.depPlan) ?? 0
    if (c.dep && Math.abs(is - was) >= 2) add(is < 1 ? say.ontime({ t: clock(c.dep, c.tzFrom) }) : is > was ? say.late({ t: clock(c.dep, c.tzFrom), n: is }) : say.earlier({ t: clock(c.dep, c.tzFrom), n: is }), 'dep')
  }
  if (waiting && left <= 30 && left > 9 && once('soon')) add(say.soon({ n: left, g: c.track ?? '' }), 'soon')
  if (waiting && left <= 6 && once('board')) add(say.board({ g: c.track ?? '' }), 'soon')
  if (!waiting && c.phase !== 'done') {
    const was = min(old?.arr, old?.arrPlan)
    const is = min(c.arr, c.arrPlan)
    const rest = Math.ceil((arr - now) / 60_000)
    if (is !== undefined && old && Math.abs(is - (was ?? 0)) >= 5) add(say.arr({ s: c.to, t: clock(c.arr, c.tzTo), n: is >= 0 ? `+${is}` : is }), 'arr')
    if (rest <= 9 && once('off')) add(say.off({ n: Math.max(1, rest), s: c.to }), 'off')
    else if (w.steady && !notes.length) notes.push({ title: `${c.train} → ${c.to}, ${clock(c.arr ?? c.arrPlan, c.tzTo)}`, body: say.steady({ t: span(rest), k: c.kmDone, m: c.km, s: c.next ?? c.to }), tag: 'live', url: w.url, quiet: true, progress: Math.round(c.progress * 100) })
  }
  return { notes, told: [...told] }
}

/** Sekunden bis zur nächsten Prüfung: selten am Vortag, alle zwei Minuten kurz vor der Abfahrt */
export function nextLook(c: Pick<LiveCard, 'phase' | 'dep' | 'depPlan' | 'arr' | 'arrPlan'>, now: number, steady = false): number | undefined {
  if (c.phase === 'done') return undefined
  const left = (Date.parse(c.dep ?? c.depPlan ?? '') - now) / 60_000
  const rest = (Date.parse(c.arr ?? c.arrPlan ?? '') - now) / 60_000
  if (c.phase === 'cancelled') return rest > 0 ? undefined : undefined
  if (left > 26 * 60) return Math.min(6 * 86_400, Math.round((left - 24 * 60) * 60))
  if (left > 180) return Math.min(3600, Math.round((left - 175) * 60))
  if (left > 45) return 600
  if (left > 0) return left < 7 ? 60 : 120
  // Rechtzeitig vor dem Aussteigen wieder da sein
  return Math.max(60, Math.min(steady ? 300 : 420, Math.round((rest - 8) * 60)))
}

/* ---------- Anlegen, prüfen, löschen ---------- */

export interface Post { id: string; round: number }
export type Enqueue = (m: Post, delay: number) => Promise<void>
/** Holt den Zug samt Echtzeit der Landesquellen */
export type Lookup = (tripId: string, lang: string) => Promise<TripLeg>
export type Send = (sub: Sub, note: Note, ttl: number) => Promise<'ok' | 'gone' | 'fail'>

/** Das Token einer Live Activity reist als Adresse mit, damit alles andere gleich bleibt */
const APPLE = 'apns:'
const asSub = (s: unknown): unknown => { const a = (s as { activity?: unknown } | undefined)?.activity; return typeof a === 'string' && /^[0-9a-f]{64,400}$/.test(a) && apnsReady() ? { endpoint: APPLE + a, keys: { p256dh: '', auth: a } } : s }
const fine = (s: unknown): s is Sub => (s as Sub | undefined)?.endpoint?.startsWith?.(APPLE) ? apnsReady() && /^apns:[0-9a-f]{64,400}$/.test((s as Sub).endpoint) : goodSub(s)

export const deliver: Send = async (sub, note, ttl) => {
  if (sub.endpoint.startsWith(APPLE)) return note.card ? sendActivity(sub.endpoint.slice(APPLE.length), note.card, note.quiet ? undefined : { title: note.title, body: note.body }) : 'ok'
  const k = await pushKeys()
  try {
    await sendNotification(sub, JSON.stringify(note), { vapidDetails: { subject: 'https://railmatrix.vercel.app', ...k }, TTL: ttl, urgency: note.quiet ? 'low' : 'high', topic: note.quiet ? 'live' : undefined, timeout: 8000 })
    return 'ok'
  } catch (e) {
    const code = (e as { statusCode?: number }).statusCode
    // Der Browser hat das Abo gelöscht
    if (code === 404 || code === 410) return 'gone'
    console.error('[push] Zustellung', code ?? (e instanceof Error ? e.message : e))
    return 'fail'
  }
}

export interface PushReply { state: 'ok' | 'bad' | 'none' | 'busy'; id?: string; key?: string }
export async function pushApi(input: unknown, lookup: Lookup, enqueue: Enqueue, send: Send = deliver, s: Shelf = shelf(), now = Date.now()): Promise<{ status: number; body: PushReply }> {
  const q = (input ?? {}) as { op?: string; sub?: unknown; tripId?: string; ab?: string; an?: string; name?: string; lang?: string; url?: string; steady?: boolean; id?: string }
  const bad = { status: 400, body: { state: 'bad' as const } }
  q.sub = asSub(q.sub)
  if (q.op === 'key') return { status: 200, body: { state: 'ok', key: (await pushKeys(s)).publicKey } }
  if (!fine(q.sub)) return bad
  if (q.op === 'stop') {
    if (!/^[0-9a-f]{40}$/.test(q.id ?? '')) return bad
    const w = await s.read<Watch>(key(q.id!))
    // Abstellen darf nur das Gerät, dem das Abo gehört
    if (!w || !same(w.sub.keys.auth, q.sub.keys.auth)) return { status: 404, body: { state: 'none' } }
    await s.remove(key(q.id!))
    return { status: 200, body: { state: 'ok' } }
  }
  const text = (x: unknown, n: number) => typeof x === 'string' && x.length > 0 && x.length <= n
  if (q.op !== 'watch' || !text(q.tripId, 300) || !text(q.ab, 120) || !text(q.an, 120) || !text(q.name, 60) || !/^\/#\/[^\s<>"]{1,900}$/.test(q.url ?? '')) return bad
  const leg = await lookup(q.tripId!, q.lang === 'de' ? 'de' : 'en')
  const card = liveCard(leg, now, q.ab, q.an)
  const delay = nextLook(card, now, q.steady)
  if (delay === undefined) return { status: 409, body: { state: 'none' } }
  const id = watchId(q.sub, q.tripId!, q.ab!)
  const old = await s.read<Watch>(key(id))
  const w: Watch = {
    v: 1, sub: { endpoint: q.sub.endpoint, keys: { p256dh: q.sub.keys.p256dh, auth: q.sub.keys.auth } }, lang: q.lang === 'de' ? 'de' : 'en', tripId: q.tripId!, ab: q.ab!, an: q.an!, name: q.name!, url: q.url!, steady: q.steady === true || undefined,
    last: pick(card), told: old?.told ?? [], round: (old?.round ?? 0) + 1, fails: 0, until: new Date(Date.parse(card.arr ?? card.arrPlan ?? '') + 6 * 3600_000).toISOString(),
  }
  await s.write(key(id), w)
  await enqueue({ id, round: w.round }, delay)
  const say = w.lang === 'de' ? DE : EN
  if (!old) await send(w.sub, { title: say.on({}), body: say.onBody({ z: `${card.train}, ${card.from} – ${card.to}` }), tag: 'on', url: w.url }, 600)
  return { status: 200, body: { state: 'ok', id } }
}
const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b))
const pick = (c: LiveCard): Watch['last'] => ({ phase: c.phase, dep: c.dep, depPlan: c.depPlan, arr: c.arr, arrPlan: c.arrPlan, track: c.track })

/** Ein Weckruf aus der Warteschlange */
export async function look(m: Post, lookup: Lookup, enqueue: Enqueue, send: Send = deliver, s: Shelf = shelf(), now = Date.now()): Promise<'stale' | 'done' | 'gone' | 'again' | 'later'> {
  const w = await s.read<Watch>(key(m.id))
  if (!w || w.round !== m.round) return 'stale'
  if (Date.parse(w.until) < now) { await s.remove(key(m.id)); return 'done' }
  let card: LiveCard
  try {
    card = liveCard(await lookup(w.tripId, w.lang), now, w.ab, w.an)
  } catch (e) {
    // Die Quelle ist kurz weg. Nach einigen Versuchen geben wir auf.
    if (w.fails >= 12) { await s.remove(key(m.id)); return 'gone' }
    const next = { ...w, fails: w.fails + 1, round: w.round + 1 }
    await s.write(key(m.id), next)
    await enqueue({ id: m.id, round: next.round }, Math.min(900, 90 * (w.fails + 1)))
    console.error('[push] Zug nicht abrufbar', e instanceof Error ? e.message : e)
    return 'later'
  }
  const { notes, told } = news(w, card, now)
  // Die Live Activity bekommt immer die ganze Karte, mit Ton nur bei echten Neuigkeiten
  const real = notes.filter((n) => !n.quiet)
  const list: Note[] = w.sub.endpoint.startsWith(APPLE) ? [{ title: real[0]?.title ?? '', body: real[0]?.body ?? '', tag: 'live', url: w.url, quiet: !real.length, card }] : notes
  for (const n of list) if ((await send(w.sub, n, n.quiet ? 300 : 1800)) === 'gone') { await s.remove(key(m.id)); return 'gone' }
  const delay = nextLook(card, now, w.steady)
  if (delay === undefined) { await s.remove(key(m.id)); return 'done' }
  // Kennt die Quelle kurz keine Echtzeit, bleibt der letzte bekannte Stand stehen, sonst gäbe es falschen Alarm
  const last = { ...pick(card)!, dep: card.dep ?? w.last?.dep, arr: card.arr ?? w.last?.arr, track: card.track ?? w.last?.track }
  const next: Watch = { ...w, last, told, fails: 0, round: w.round + 1 }
  await s.write(key(m.id), next)
  await enqueue({ id: m.id, round: next.round }, delay)
  return 'again'
}
