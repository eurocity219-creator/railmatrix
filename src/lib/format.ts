import type { Call, Moment, TripLeg } from '../../shared/types.ts'
import { currentDelay, late } from '../../server/delays.ts'
import { sameStop } from '../../shared/names.ts'
import { settings } from './store.ts'
import type { T } from './i18n.ts'

export { currentDelay, late, sameStop }
const locale = () => (settings.get().lang === 'en' ? 'en-GB' : 'de-AT')
const cache = new Map<string, Intl.DateTimeFormat>()
const fmt = (opts: Intl.DateTimeFormatOptions) => {
  const k = locale() + JSON.stringify(opts)
  let f = cache.get(k)
  if (!f) cache.set(k, (f = new Intl.DateTimeFormat(locale(), opts)))
  return f
}
/** Uhrzeit am Ort des Halts, damit eine Reise nach London stimmt. */
export const clock = (t: string | number, tz?: string) => {
  try {
    return fmt({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: tz }).format(new Date(t))
  } catch {
    return fmt({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(t))
  }
}
export const best = (m: Moment) => m.live ?? m.plan
export const at = (c: Call) => c.dep ?? c.arr

const dayKey = (t: number) => {
  const d = new Date(t)
  return d.getFullYear() * 10000 + d.getMonth() * 100 + d.getDate()
}
export function day(t: string | number, tr: T, long = false): string {
  const ms = new Date(t).getTime()
  const now = Date.now()
  if (dayKey(ms) === dayKey(now)) return tr('day0')
  if (dayKey(ms) === dayKey(now + 86_400_000)) return tr('day1')
  if (dayKey(ms) === dayKey(now - 86_400_000)) return tr('dayM')
  return fmt(long ? { weekday: 'long', day: 'numeric', month: 'long' } : { weekday: 'short', day: 'numeric', month: 'numeric' }).format(ms)
}
export const dayDiff = (a: string, b: string) => {
  const s = (t: string) => new Date(new Date(t).toDateString()).getTime()
  return Math.round((s(b) - s(a)) / 86_400_000)
}
export function span(min: number, tr: T): string {
  const h = Math.floor(min / 60)
  const m = Math.round(min % 60)
  return h ? tr('hours', { h, m: String(m).padStart(2, '0') }) : tr('minutesShort', { n: m })
}
export const changes = (n: number, tr: T) => (n === 0 ? tr('changes0') : n === 1 ? tr('changes1') : tr('changesN', { n }))

/** "Wien Hbf" bleibt, "Frankfurt (Main) Hbf" wird für enge Stellen gekürzt. */
export const shortName = (n: string) => n.replace(/\s*\([^)]*\)/g, '').replace(/,.*$/, '').replace(/\bHauptbahnhof\b/, 'Hbf')

export const toLocalInput = (ms: number) => {
  const d = new Date(ms)
  const p = (n: number) => String(n).padStart(2, '0')
  return { date: `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`, time: `${p(d.getHours())}:${p(d.getMinutes())}` }
}
export const fromLocalInput = (date: string, time: string) => new Date(`${date}T${time || '00:00'}`).getTime()

/** Bewertung eines Umstiegs in Minuten zwischen Ankunft und Abfahrt. */
export function transfer(a: TripLeg, b: TripLeg, walkMin = 0): { minutes: number; state: 'safe' | 'tight' | 'missed' } {
  const arr = a.calls.at(-1)!
  const dep = b.calls[0]
  const minutes = Math.round((Date.parse(best(dep.dep!)) - Date.parse(best(arr.arr!))) / 60_000)
  const spare = minutes - walkMin
  const samePlatform = !!arr.track && arr.track === dep.track
  // Der Weg ist schon eingerechnet, wenn der Planer einen nennt. Dann reicht wenig Luft.
  const need = walkMin ? 0 : 1
  if (a.cancelled || b.cancelled || arr.cancelled || dep.cancelled || spare < need) return { minutes, state: 'missed' }
  return { minutes, state: spare < (samePlatform || walkMin ? 2 : 5) ? 'tight' : 'safe' }
}
