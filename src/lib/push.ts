/** Benachrichtigungen am Gerät. Welche Fahrten wir beobachten, steht nur hier und als Zettel am Server, bis die Fahrt vorbei ist. */
import { settings, store } from './store.ts'

export interface Watching { id: string; tripId: string; ab: string; an: string; name: string; url: string; until: string; steady?: boolean }
export const watching = store<Watching[]>('rm.watching', [])
export type PushProblem = 'install' | 'denied' | 'no' | 'over' | 'fail'

const ios = () => /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const standalone = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
export const android = () => /Android/.test(navigator.userAgent)
/** Was fehlt noch, bevor es klappen kann? */
export function pushProblem(): PushProblem | undefined {
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return ios() && !standalone() ? 'install' : 'no'
  return Notification.permission === 'denied' ? 'denied' : undefined
}
const post = async (body: object): Promise<{ status: number; state?: string; id?: string; key?: string }> => {
  const r = await fetch('/api/push', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  return { status: r.status, ...((await r.json().catch(() => ({}))) as object) }
}
const bytes = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
async function subscription(): Promise<PushSubscription> {
  const reg = await navigator.serviceWorker.ready
  const { key } = await post({ op: 'key' })
  if (!key) throw new Error('kein Schlüssel')
  const old = await reg.pushManager.getSubscription()
  const mine = old?.options.applicationServerKey
  if (old && mine && btoa(String.fromCharCode(...new Uint8Array(mine))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') === key.replace(/=+$/, '')) return old
  await old?.unsubscribe()
  return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) })
}

/** Muss direkt aus einem Tipp heraus laufen, sonst fragt der Browser nicht nach der Erlaubnis. */
export async function watch(w: Omit<Watching, 'id'>): Promise<PushProblem | undefined> {
  const missing = pushProblem()
  if (missing) return missing
  try {
    if ((await Notification.requestPermission()) !== 'granted') return 'denied'
    const sub = (await subscription()).toJSON()
    const r = await post({ op: 'watch', sub, tripId: w.tripId, ab: w.ab, an: w.an, name: w.name, url: `/${w.url}`, steady: w.steady, lang: settings.get().lang })
    if (r.status === 409) return 'over'
    if (!r.id) return 'fail'
    watching.set((o) => [...o.filter((x) => x.id !== r.id), { ...w, id: r.id! }])
    return undefined
  } catch { return 'fail' }
}
export async function unwatch(id: string): Promise<void> {
  watching.set((o) => o.filter((x) => x.id !== id))
  try {
    const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription()
    if (sub) await post({ op: 'stop', sub: sub.toJSON(), id })
  } catch { /* der Zettel verfällt nach der Fahrt von selbst */ }
}
/** Vergangenes aus der Liste nehmen */
export const tidy = () => { const now = Date.now(); if (watching.get().some((w) => Date.parse(w.until) < now)) watching.set((o) => o.filter((w) => Date.parse(w.until) >= now)) }
