/** Abrufe nach außen: Zeitlimit, Kennung, Zwischenspeicher und faire Abruf-Grenzen je Anbieter. */

export const USER_AGENT = 'RailMatrix/1.0 (+https://github.com/eurocity219-creator/railmatrix)'

export class UpstreamError extends Error {
  kind: 'upstream' | 'busy' | 'timeout' | 'not_found'
  constructor(kind: UpstreamError['kind'], message: string) {
    super(message)
    this.kind = kind
  }
}

/** Speicher, den sich alle Serverinstanzen teilen. Auf Vercel der Runtime Cache, sonst keiner. */
export interface Shared { get(key: string): Promise<unknown>; set(key: string, value: unknown, options: { ttl: number }): Promise<unknown> }
let shared: Shared | undefined
export const useShared = (s: Shared) => { shared = s }

interface Entry { at: number; ttl: number; value: Promise<unknown> }
const cache = new Map<string, Entry>()
const MAX_ENTRIES = 400

interface Rule {
  /** Abrufe je Minute, die sich eine Instanz erlaubt */
  perMinute: number
  /** Mindestabstand zwischen zwei Abrufen in Millisekunden */
  gap?: number
  /** Sekunden, die ein Fehler gemerkt wird, statt gleich wieder anzuklopfen */
  rest: number
  /** Antworten und Zählung gelten für alle Instanzen gemeinsam */
  shared?: boolean
}
const RULES: Record<string, Rule> = {
  'api.transitous.org': { perMinute: 120, rest: 8 },
  // Erlaubt sind 10 Abrufe je Minute und einer je Bahnhof und Minute
  'dbf.finalrewind.org': { perMinute: 8, rest: 60, shared: true },
  'apis.deutschebahn.com': { perMinute: 50, rest: 20, shared: true },
  // Erlaubt sind 3 je Sekunde
  'api.irail.be': { perMinute: 60, gap: 340, rest: 20 },
  'transport.opendata.ch': { perMinute: 60, rest: 20 },
  'rata.digitraffic.fi': { perMinute: 60, rest: 20 },
  'api.entur.io': { perMinute: 60, rest: 20 },
  'api.irishrail.ie': { perMinute: 30, rest: 30 },
  'api.trafikinfo.trafikverket.se': { perMinute: 60, rest: 30 },
  'api1.raildata.org.uk': { perMinute: 60, rest: 30 },
  'de.wikipedia.org': { perMinute: 60, rest: 60 },
  'commons.wikimedia.org': { perMinute: 60, rest: 60 },
  'data.sbb.ch': { perMinute: 30, rest: 60, shared: true },
}
const DEFAULT: Rule = { perMinute: 30, rest: 20 }
const used = new Map<string, number[]>()
const next = new Map<string, number>()

async function spend(host: string, rule: Rule) {
  const now = Date.now()
  const log = (used.get(host) ?? []).filter((t) => now - t < 60_000)
  if (log.length >= rule.perMinute) throw new UpstreamError('busy', 'Abrufgrenze erreicht')
  log.push(now)
  used.set(host, log)
  if (rule.shared && shared) {
    // Zählt über alle Instanzen. Bei gleichzeitigen Abrufen ist die Zahl nicht exakt, daher der Abstand zur echten Grenze.
    const key = `count:${host}:${Math.floor(now / 60_000)}`
    const n = Number((await shared.get(key).catch(() => 0)) ?? 0)
    if (n >= rule.perMinute) throw new UpstreamError('busy', 'Abrufgrenze erreicht')
    await shared.set(key, n + 1, { ttl: 90 }).catch(() => undefined)
  }
  if (rule.gap) {
    const at = Math.max(now, next.get(host) ?? 0)
    if (at - now > 4000) throw new UpstreamError('busy', 'Abrufgrenze erreicht')
    next.set(host, at + rule.gap)
    if (at > now) await new Promise((r) => setTimeout(r, at - now))
  }
}

export interface FetchOptions {
  /** Sekunden, die eine Antwort wiederverwendet wird */
  ttl?: number
  timeout?: number
  headers?: Record<string, string>
  body?: string
  as?: 'json' | 'text'
}

/** Für das Protokoll: Schlüssel gehören da nicht hinein. */
const safe = (url: string) => url.replace(/((?:access|api|client)[-_]?(?:id|key)=)[^&]*/gi, '$1…').slice(0, 300)

export async function load<T>(url: string, opts: FetchOptions = {}): Promise<T> {
  const { ttl = 20, timeout = 9000, as = 'json' } = opts
  const host = new URL(url).hostname
  const rule = RULES[host] ?? DEFAULT
  const key = url + (opts.body ?? '')
  const hit = cache.get(key)
  if (hit && Date.now() - hit.at < hit.ttl * 1000) return hit.value as Promise<T>

  const value = (async () => {
    if (rule.shared && shared) {
      const known = (await shared.get(key).catch(() => undefined)) as { ok: boolean; data?: unknown } | undefined
      if (known?.ok) return known.data
      if (known) throw new UpstreamError('upstream', 'Quelle macht Pause')
    }
    await spend(host, rule)
    let res: Response
    try {
      res = await fetch(url, {
        method: opts.body ? 'POST' : 'GET',
        body: opts.body,
        headers: { 'User-Agent': USER_AGENT, Accept: as === 'json' ? 'application/json' : '*/*', ...opts.headers },
        signal: AbortSignal.timeout(timeout),
      })
    } catch (e) {
      const slow = e instanceof Error && e.name === 'TimeoutError'
      throw new UpstreamError(slow ? 'timeout' : 'upstream', slow ? 'Zeitüberschreitung' : 'Nicht erreichbar')
    }
    if (res.status === 404) throw new UpstreamError('not_found', 'Nicht gefunden')
    if (res.status === 429) throw new UpstreamError('busy', 'Quelle ist ausgelastet')
    if (!res.ok) {
      console.warn('[upstream]', res.status, safe(url), (await res.text().catch(() => '')).slice(0, 200))
      throw new UpstreamError(res.status < 500 ? 'not_found' : 'upstream', `Antwort ${res.status}`)
    }
    const data = as === 'json' ? await res.json() : await res.text()
    if (rule.shared && shared) await shared.set(key, { ok: true, data }, { ttl }).catch(() => undefined)
    return data
  })()

  if (cache.size >= MAX_ENTRIES) cache.delete(cache.keys().next().value!)
  const entry: Entry = { at: Date.now(), ttl: Math.max(ttl, timeout / 1000), value }
  cache.set(key, entry)
  value.then(
    () => Object.assign(entry, { at: Date.now(), ttl }),
    (e) => {
      // Die eigene Grenze ist gleich wieder frei. Alles andere bekommt eine Pause.
      if (e instanceof UpstreamError && e.message === 'Abrufgrenze erreicht') return cache.delete(key)
      Object.assign(entry, { at: Date.now(), ttl: rule.rest })
      if (rule.shared && shared && e instanceof UpstreamError && e.message !== 'Quelle macht Pause') void shared.set(key, { ok: false }, { ttl: rule.rest }).catch(() => undefined)
    },
  )
  return value as Promise<T>
}

/** Ergebnis einer teuren Berechnung für alle Instanzen aufheben. */
export async function remember<T>(key: string, ttl: number, make: () => Promise<T>): Promise<T> {
  const hit = cache.get(key)
  if (hit && Date.now() - hit.at < hit.ttl * 1000) return hit.value as Promise<T>
  const value = (async () => {
    const known = shared ? await shared.get(key).catch(() => undefined) : undefined
    if (known) return known as T
    const fresh = await make()
    if (shared) await shared.set(key, fresh, { ttl }).catch(() => undefined)
    return fresh
  })()
  cache.set(key, { at: Date.now(), ttl, value })
  value.catch(() => cache.delete(key))
  return value
}

export function query(params: Record<string, string | number | boolean | undefined | null>): string {
  const q = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') q.set(k, String(v))
  return q.toString()
}
