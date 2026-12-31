/** Reisetagebuch: gefahrene Züge mit Kilometern, Ländern und Fahrzeit. */
import { decodePolyline } from '../../server/polyline.ts'
import type { Call, Insight, Mode, TripLeg } from '../../shared/types.ts'
import { request } from './api.ts'
import { locale } from './i18n.ts'
import { store } from './store.ts'

export interface Spot { name: string; lat: number; lon: number; country?: string; tz?: string }
export interface Ride {
  id: string; tripId?: string; name: string; number?: string; category: string; mode: Mode; operator?: string
  from: Spot; to: Spot
  dep: string; arr: string
  /** Tatsächliche Zeiten, falls eine Quelle sie kannte */
  depLive?: string; arrLive?: string
  km: number
  /** Kilometer stammen vom Gleisverlauf. Sonst ist es der Weg von Halt zu Halt. */
  exact: boolean
  /** Kilometer je Land */
  lands: Record<string, number>
  /** Weg, vereinfacht, für die Karte */
  path: string
  demo?: boolean
  /** Letzte Änderung, für den Abgleich zwischen Geräten */
  at: number
  gone?: boolean
}
export const rides = store<Ride[]>('rm.rides', [])
export const rideKey = (l: Pick<TripLeg, 'tripId'>, a: Pick<Call, 'name'>, b: Pick<Call, 'name'>) => `${l.tripId}|${a.name}|${b.name}`
export const ridePath = (r: Ride) => decodePolyline(r.path, 4) as [number, number][]
export const minutesOf = (r: Ride) => Math.max(0, Math.round((Date.parse(r.arrLive ?? r.arr) - Date.parse(r.depLive ?? r.dep)) / 60_000))
export const lateOf = (r: Ride) => (r.arrLive ? Math.round((Date.parse(r.arrLive) - Date.parse(r.arr)) / 60_000) : undefined)
export function keep(list: Ride[]) {
  rides.set((old) => [...list, ...old.filter((o) => !list.some((n) => n.id === o.id))].sort((x, y) => y.dep.localeCompare(x.dep)))
}
/** Löschen heißt markieren, sonst käme die Fahrt vom anderen Gerät zurück. */
export const drop = (id: string) => rides.set((old) => old.map((o) => (o.id === id ? { ...o, path: '', gone: true, at: Date.now() } : o)))

export const riding = (r: Ride) => Date.parse(r.arrLive ?? r.arr) > Date.now()
/** Wer noch im Zug einträgt, kennt die Ankunft nicht. Nach der Fahrt holen wir die echten Zeiten nach. */
export async function settleRides() {
  const now = Date.now()
  const end = (r: Ride) => Date.parse(r.arrLive ?? r.arr)
  const open = rides.get().filter((r) => !r.gone && !r.demo && r.tripId && r.at < end(r) && now > end(r) + 5 * 60_000 && now - end(r) < 20 * 3600_000)
  for (const r of open.slice(0, 5)) {
    const x = await request<Insight>('trip', { id: r.tripId }).catch(() => undefined)
    if (!x) continue
    const dep = x.trip.calls.find((c) => c.name === r.from.name && c.dep?.plan === r.dep)?.dep?.live
    const arr = x.trip.calls.find((c) => c.name === r.to.name && c.arr?.plan === r.arr)?.arr?.live
    keep([{ ...r, depLive: dep ?? r.depLive, arrLive: arr ?? r.arrLive, at: Date.now() }])
  }
}

export interface Sums { km: number; minutes: number; count: number; late: number; known: number; onTime: number; lands: [string, number][]; stations: number; longest?: Ride; fastest?: { r: Ride; kmh: number } }
export function sums(list: Ride[]): Sums {
  const lands: Record<string, number> = {}
  const places = new Set<string>()
  const out: Sums = { km: 0, minutes: 0, count: list.length, late: 0, known: 0, onTime: 0, lands: [], stations: 0 }
  for (const r of list) {
    const m = minutesOf(r)
    out.km += r.km
    out.minutes += m
    const l = riding(r) ? undefined : lateOf(r)
    if (l !== undefined) {
      out.known++
      if (l >= 1) out.late += l
      else out.onTime++
    }
    for (const [k, v] of Object.entries(r.lands)) lands[k] = (lands[k] ?? 0) + v
    places.add(r.from.name).add(r.to.name)
    if (!out.longest || r.km > out.longest.km) out.longest = r
    const kmh = m >= 15 ? r.km / (m / 60) : 0
    if (kmh && (!out.fastest || kmh > out.fastest.kmh)) out.fastest = { r, kmh }
  }
  out.lands = Object.entries(lands).sort((a, b) => b[1] - a[1])
  out.stations = places.size
  return out
}
export const flag = (cc: string) => (/^[A-Z]{2}$/.test(cc) ? String.fromCodePoint(...[...cc].map((c) => 0x1f1a5 + c.charCodeAt(0))) : '')
const names = new Map<string, Intl.DisplayNames>()
export const landName = (cc: string, lang = locale()) => {
  let n = names.get(lang)
  if (!n) names.set(lang, (n = new Intl.DisplayNames([lang, 'en'], { type: 'region' })))
  try { return n.of(cc) ?? cc } catch { return cc }
}
