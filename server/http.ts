/** Abrufe nach außen: Zeitlimit, Kennung, Zwischenspeicher und faire Abruf-Grenzen je Anbieter. */

export const USER_AGENT = 'RailMatrix/1.0 (+https://github.com/eurocity219-creator/railmatrix)'

export class UpstreamError extends Error {
  kind: 'upstream' | 'busy' | 'timeout' | 'not_found'
  constructor(kind: UpstreamError['kind'], message: string) {
    super(message)
    this.kind = kind
  }
}

interface Entry { at: number; ttl: number; value: Promise<unknown> }
const cache = new Map<string, Entry>()
const MAX_ENTRIES = 400

/** Abrufe je Minute, die sich diese Instanz selbst erlaubt. */
const BUDGET: Record<string, number> = {
  'api.transitous.org': 120,
  'dbf.finalrewind.org': 8,
  'apis.deutschebahn.com': 50,
  'api.irail.be': 60,
  'transport.opendata.ch': 60,
  'rata.digitraffic.fi': 60,
  'api.entur.io': 60,
}
const used = new Map<string, number[]>()

function spend(host: string) {
  const now = Date.now()
  const log = (used.get(host) ?? []).filter((t) => now - t < 60_000)
  if (log.length >= (BUDGET[host] ?? 30)) throw new UpstreamError('busy', `${host}: Abrufgrenze erreicht`)
  log.push(now)
  used.set(host, log)
}

export interface FetchOptions {
  /** Sekunden, die eine Antwort wiederverwendet wird */
  ttl?: number
  timeout?: number
  headers?: Record<string, string>
  body?: string
  as?: 'json' | 'text'
}

export async function load<T>(url: string, opts: FetchOptions = {}): Promise<T> {
  const { ttl = 20, timeout = 9000, as = 'json' } = opts
  const key = url + (opts.body ?? '')
  const hit = cache.get(key)
  if (hit && Date.now() - hit.at < hit.ttl * 1000) return hit.value as Promise<T>

  const value = (async () => {
    spend(new URL(url).hostname)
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
      console.warn('[upstream]', res.status, url.slice(0, 300), (await res.text().catch(() => '')).slice(0, 200))
      throw new UpstreamError(res.status < 500 ? 'not_found' : 'upstream', `Antwort ${res.status}`)
    }
    return as === 'json' ? res.json() : res.text()
  })()

  if (cache.size >= MAX_ENTRIES) cache.delete(cache.keys().next().value!)
  cache.set(key, { at: Date.now(), ttl, value })
  value.catch(() => cache.delete(key))
  return value as Promise<T>
}

export function query(params: Record<string, string | number | boolean | undefined | null>): string {
  const q = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') q.set(k, String(v))
  return q.toString()
}
