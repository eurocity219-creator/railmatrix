import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { ApiError } from '../../shared/types.ts'
import { settings } from './store.ts'

export class RequestError extends Error {
  code: ApiError['error'] | 'offline'
  constructor(code: RequestError['code']) {
    super(code)
    this.code = code
  }
}

export type Params = Record<string, string | number | boolean | undefined | null>
const STATIC = import.meta.env.VITE_DEMO_ONLY === '1'

export async function request<R>(path: string, params: Params = {}, signal?: AbortSignal): Promise<R> {
  return (await fetchData<R>(path, params, signal)).data
}
/** `old`: Der Service Worker hat mangels Netz den letzten bekannten Stand geliefert. */
async function fetchData<R>(path: string, params: Params, signal?: AbortSignal): Promise<{ data: R; old: boolean }> {
  const q = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '' && v !== false) q.set(k, v === true ? '1' : String(v))
  const { lang, demo } = settings.get()
  q.set('lang', lang)
  if (demo || STATIC) q.set('demo', '1')
  if (STATIC) {
    const [{ handle }, { demo: backend }] = await Promise.all([import('../../server/api.ts'), import('../../server/demo/motis.ts')])
    const out = await handle(new URL(`https://demo.local/api/${path}?${q}`), async () => backend)
    if (out.status !== 200) throw new RequestError((out.body as ApiError).error)
    return { data: structuredClone(out.body) as R, old: false }
  }
  let res: Response
  try {
    res = await fetch(`/api/${path}?${q}`, { signal })
  } catch (e) {
    if (signal?.aborted) throw e
    throw new RequestError(navigator.onLine === false ? 'offline' : 'upstream')
  }
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as ApiError | null
    throw new RequestError(body?.error ?? 'upstream')
  }
  return { data: (await res.json()) as R, old: res.headers.get('X-Old') === '1' }
}
/** Zeitpunkt, zu dem der Server die Antwort zusammengestellt hat */
function madeAt(data: unknown): number | undefined {
  const d = data as { updatedAt?: string; trip?: { updatedAt?: string } } | null
  const t = Date.parse(d?.updatedAt ?? d?.trip?.updatedAt ?? '')
  return Number.isNaN(t) ? undefined : t
}

interface Hit { data: unknown; at: number }
const memory = new Map<string, Hit>()
export const peek = <R,>(key: string) => memory.get(key)?.data as R | undefined

export interface Query<R> { data?: R; error?: RequestError; loading: boolean; at?: number; reload(): void }

/** Lädt, zeigt sofort den letzten Stand und frischt auf, solange die Seite sichtbar ist. */
export function useApi<R>(path: string | null, params: Params = {}, every = 0): Query<R> {
  const s = useSyncExternalStore(settings.subscribe, settings.get)
  const key = path ? JSON.stringify([path, params, s.lang, s.demo]) : ''
  const [, bump] = useState(0)
  const [state, setState] = useState<{ key: string; error?: RequestError; loading: boolean }>({ key, loading: !!path })
  const run = useRef<() => void>(() => {})

  useEffect(() => {
    if (!path) return
    const ctl = new AbortController()
    let timer = 0
    let busy = false
    const load = async () => {
      window.clearTimeout(timer)
      if (busy) return
      busy = true
      setState((o) => ({ key, loading: true, error: o.key === key && memory.has(key) ? o.error : undefined }))
      try {
        const { data, old } = await fetchData<R>(path, params, ctl.signal)
        if (memory.size > 60) memory.delete(memory.keys().next().value!)
        memory.set(key, { data, at: (old ? madeAt(data) : undefined) ?? Date.now() })
        if (!ctl.signal.aborted) setState({ key, loading: false, error: old ? new RequestError('offline') : undefined })
      } catch (e) {
        if (!ctl.signal.aborted) setState({ key, loading: false, error: e instanceof RequestError ? e : new RequestError('upstream') })
      }
      busy = false
      if (every && !ctl.signal.aborted) timer = window.setTimeout(tick, every)
    }
    const tick = () => {
      if (document.visibilityState === 'visible') void load()
      else timer = window.setTimeout(tick, every)
    }
    run.current = load
    const hit = memory.get(key)
    if (!hit || Date.now() - hit.at > Math.max(every, 20_000)) void load()
    else {
      setState({ key, loading: false })
      if (every) timer = window.setTimeout(tick, every)
    }
    const wake = () => {
      const h = memory.get(key)
      if (every && document.visibilityState === 'visible' && (!h || Date.now() - h.at > every)) void load()
    }
    document.addEventListener('visibilitychange', wake)
    window.addEventListener('online', load)
    return () => {
      ctl.abort()
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', wake)
      window.removeEventListener('online', load)
    }
    // key fasst path und params zusammen
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, every])

  const hit = path ? memory.get(key) : undefined
  const mine = state.key === key
  return {
    data: hit?.data as R | undefined, at: hit?.at, error: mine ? state.error : undefined, loading: path ? (mine ? state.loading : !hit) : false,
    reload: useCallback(() => {
      run.current()
      bump((n) => n + 1)
    }, []),
  }
}
