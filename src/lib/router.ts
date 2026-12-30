import { useSyncExternalStore } from 'react'

export interface Route { path: string; params: URLSearchParams; full: string }
const parse = (hash: string): Route => {
  const full = hash.replace(/^#/, '') || '/'
  const [path, q = ''] = full.split('?')
  return { path: path || '/', params: new URLSearchParams(q), full }
}
let current = parse(location.hash)
let depth = 0
const listeners = new Set<() => void>()
const scroll = new Map<string, number>()
/** Letzte Liste (Suche, Ergebnisse, Tafel). Am großen Bildschirm bleibt sie neben dem Detail stehen. */
let list: Route = isList(current.path) ? current : parse('#/')
export function isList(path: string) {
  return path === '/' || path === '/verbindungen' || path === '/bahnhof' || path === '/gemerkt'
}

window.addEventListener('hashchange', () => {
  current = parse(location.hash)
  if (isList(current.path)) list = current
  listeners.forEach((l) => l())
  const y = scroll.get(current.full) ?? 0
  requestAnimationFrame(() => window.scrollTo(0, y))
})
if ('scrollRestoration' in history) history.scrollRestoration = 'manual'

export const href = (path: string, params: Record<string, string | number | boolean | undefined | null> = {}) => {
  const q = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '' && v !== false) q.set(k, v === true ? '1' : String(v))
  const s = q.toString()
  return `#${path}${s ? `?${s}` : ''}`
}
export function go(to: string, replace = false) {
  scroll.set(current.full, window.scrollY)
  if (replace) {
    history.replaceState(null, '', to)
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  } else {
    depth++
    location.hash = to.replace(/^#/, '')
  }
}
export function back(fallback = '#/') {
  if (depth > 0) {
    depth--
    history.back()
  } else go(fallback, true)
}
/** Vor dem Verlassen über einen Link die Position merken. */
document.addEventListener('click', (e) => {
  const a = (e.target as Element).closest?.('a[href^="#/"]')
  if (a && !e.defaultPrevented && !e.metaKey && !e.ctrlKey) {
    scroll.set(current.full, window.scrollY)
    if (a.getAttribute('href') !== `#${current.full}`) depth++
  }
}, true)

const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => listeners.delete(fn)
}
export const useRoute = () => useSyncExternalStore(subscribe, () => current)
export const useListRoute = () => useSyncExternalStore(subscribe, () => list)
