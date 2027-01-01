import { useSyncExternalStore } from 'react'
import { flushSync } from 'react-dom'

export interface Route { path: string; params: URLSearchParams; full: string }
const parse = (hash: string): Route => {
  const full = hash.replace(/^#/, '') || '/'
  const [path, q = ''] = full.split('?')
  return { path: path || '/', params: new URLSearchParams(q), full }
}
let current = parse(location.hash)
/** Wie viele Seiten der App hinter dieser liegen. Steht im Verlauf, damit es auch nach dem Browser-Zurück stimmt. */
let depth: number = history.state?.depth ?? 0
const listeners = new Set<() => void>()
const scroll = new Map<string, number>()
/** Letzte Liste (Suche, Ergebnisse, Tafel). Am großen Bildschirm bleibt sie neben dem Detail stehen. */
let list: Route = isList(current.path) ? current : parse('#/')
export function isList(path: string) {
  return path === '/' || path === '/verbindungen' || path === '/bahnhof' || path === '/gemerkt'
}

/** Die Reise, aus der ein Zug geöffnet wurde. Am großen Bildschirm führt ein Pfeil dorthin zurück. */
let trail: Route | undefined = current.path === '/reise' ? current : undefined
const follow = () => {
  if (current.path === '/reise') trail = current
  else if (current.path !== '/zug') trail = undefined
}

window.addEventListener('hashchange', () => {
  // Ein neuer Eintrag hat noch keinen Zustand, ein alter bringt seinen mit
  const old = typeof history.state?.depth === 'number'
  const was = current
  const before = depth
  current = parse(location.hash)
  if (isList(current.path)) list = current
  else if (old && history.state.list) list = parse(history.state.list)
  if (old) depth = history.state.depth
  else history.replaceState({ depth: ++depth, list: list.full }, '')
  follow()
  // Zurück landet man an der alten Stelle, vorwärts oben
  const y = old ? scroll.get(current.full) ?? 0 : 0
  const show = () => listeners.forEach((l) => l())
  const way = depth > before ? 'vor' : depth < before ? 'zurueck' : 'gleich'
  if (way === 'gleich' || !smooth(was, current)) {
    show()
    requestAnimationFrame(() => window.scrollTo(0, y))
    return
  }
  // Die angetippte Karte wächst zur Kopfkarte der Reise, beim Zurückgehen umgekehrt
  const id = (way === 'vor' ? current : was).params.get('id')
  const ticket = () => (id && [was.path, current.path].includes('/verbindungen') && [was.path, current.path].includes('/reise') ? document.querySelector<HTMLElement>(`[data-ticket="${CSS.escape(id)}"]`) : null)
  const root = document.documentElement
  root.dataset.way = way
  ticket()?.style.setProperty('view-transition-name', 'ticket')
  const v = document.startViewTransition(() => {
    flushSync(show)
    window.scrollTo(0, y)
    ticket()?.style.setProperty('view-transition-name', 'ticket')
  })
  void v.finished.finally(() => {
    delete root.dataset.way
    ticket()?.style.removeProperty('view-transition-name')
  })
})
/** Nur am Handy, nicht zur Karte und nicht, wenn jemand weniger Bewegung will. */
const calm = matchMedia('(prefers-reduced-motion: reduce)')
const wide = matchMedia('(min-width: 1000px)')
const smooth = (a: Route, b: Route) => typeof document.startViewTransition === 'function' && !calm.matches && !wide.matches && document.visibilityState === 'visible' && a.path !== '/karte' && b.path !== '/karte'
if (typeof history.state?.depth !== 'number') history.replaceState({ depth }, '')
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
    history.replaceState({ depth, list: list.full }, '', to)
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  } else location.hash = to.replace(/^#/, '')
}
export function back(fallback = '#/') {
  if (depth > 0) history.back()
  else go(fallback, true)
}
/** Vor dem Verlassen über einen Link die Position merken. */
document.addEventListener('click', (e) => {
  const a = (e.target as Element).closest?.('a[href^="#/"]')
  if (a && !e.defaultPrevented && !e.metaKey && !e.ctrlKey) {
    scroll.set(current.full, window.scrollY)
  }
}, true)

const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => listeners.delete(fn)
}
export const useRoute = () => useSyncExternalStore(subscribe, () => current)
export const useTrail = () => useSyncExternalStore(subscribe, () => trail)
export const useListRoute = () => useSyncExternalStore(subscribe, () => list)
