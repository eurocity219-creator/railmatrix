import type { Call, Moment, TripLeg } from '../../shared/types.ts'
import { currentDelay, late } from '../../server/delays.ts'
import { localDate, localTime, localToUtc } from '../../server/time.ts'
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

/** Zeitzone des Geräts, wenn der Halt keine nennt */
const HERE = Intl.DateTimeFormat().resolvedOptions().timeZone
const dayKey = (t: number, tz = HERE) => localDate(t, tz)
/** "Heute" am Ort des Halts: In Helsinki ist schon morgen, wenn es in Wien noch 23:30 ist. */
export function day(t: string | number, tr: T, long = false, tz?: string): string {
  const ms = new Date(t).getTime()
  const now = Date.now()
  if (dayKey(ms, tz) === dayKey(now, tz)) return tr('day0')
  if (dayKey(ms, tz) === dayKey(now + 86_400_000, tz)) return tr('day1')
  if (dayKey(ms, tz) === dayKey(now - 86_400_000, tz)) return tr('dayM')
  return fmt({ ...(long ? { weekday: 'long', day: 'numeric', month: 'long' } : { weekday: 'short', day: 'numeric', month: 'numeric' }), timeZone: tz }).format(ms)
}
export const dayDiff = (a: string, b: string, from?: string, to?: string) =>
  Math.round((Date.parse(dayKey(Date.parse(b), to)) - Date.parse(dayKey(Date.parse(a), from))) / 86_400_000)
export function span(min: number, tr: T): string {
  const h = Math.floor(min / 60)
  const m = Math.round(min % 60)
  return h ? tr('hours', { h, m: String(m).padStart(2, '0') }) : tr('minutesShort', { n: m })
}
export const changes = (n: number, tr: T) => (n === 0 ? tr('changes0') : n === 1 ? tr('changes1') : tr('changesN', { n }))

/** "Wien Hbf" bleibt, "Frankfurt (Main) Hbf" wird für enge Stellen gekürzt. */
export const shortName = (n: string) => n.replace(/\s*\([^)]*\)/g, '').replace(/,.*$/, '').replace(/\bHauptbahnhof\b/, 'Hbf')

export const toLocalInput = (ms: number, tz = HERE) => ({ date: localDate(ms, tz), time: localTime(ms, tz) })
export const fromLocalInput = (date: string, time: string, tz = HERE) => {
  const [y, mo, d] = date.split('-').map(Number)
  const [h, mi] = (time || '00:00').split(':').map(Number)
  return localToUtc(y, mo, d, h, mi, tz)
}

/** Bewertung eines Umstiegs in Minuten zwischen Ankunft und Abfahrt. */
export function transfer(a: TripLeg, b: TripLeg, walkMin = 0): { minutes: number; state: 'safe' | 'tight' | 'missed' } {
  const arr = a.calls.at(-1)!
  const dep = b.calls[0]
  const minutes = Math.round((Date.parse(best(dep.dep!)) - Date.parse(best(arr.arr!))) / 60_000)
  // Am selben Bahnsteig gibt es keinen Weg, auch wenn der Planer pauschal einen annimmt
  const samePlatform = !!arr.track && arr.track === dep.track && sameStop(arr.name, dep.name)
  const walk = samePlatform ? 0 : walkMin
  if (a.cancelled || b.cancelled || arr.cancelled || dep.cancelled || arr.arrCancelled || dep.depCancelled) return { minutes, state: 'missed' }
  // Die Wegzeit ist großzügig geschätzt. Wer sich beeilt, schafft es oft in der Hälfte.
  if (minutes < Math.max(1, walk / 2)) return { minutes, state: 'missed' }
  return { minutes, state: minutes - walk < (samePlatform || walk ? 2 : 5) ? 'tight' : 'safe' }
}
