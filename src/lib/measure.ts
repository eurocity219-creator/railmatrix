/** Misst eine Fahrt aus. Wird nur beim Eintragen geladen, weil die Landesgrenzen mitkommen. */
import { countryAt } from '../../server/country.ts'
import { encodePolyline, simplify } from '../../server/polyline.ts'
import { distance } from '../../shared/landmarks.ts'
import type { Call, TripLeg } from '../../shared/types.ts'
import { type Ride, rideKey, type Spot } from './ride.ts'
import { pathOf } from './track.ts'

/** Schneidet den Weg zwischen zwei Halten heraus. */
export function between(path: [number, number][], calls: Call[], from: number, to: number): [number, number][] {
  if (from === 0 && to === calls.length - 1) return path
  let at = 0
  const idx = calls.map((c) => {
    let best = at
    let d = Infinity
    for (let i = at; i < path.length; i++) {
      const e = distance([c.lon, c.lat], path[i])
      if (e < d) { d = e; best = i }
    }
    return (at = best)
  })
  return path.slice(idx[from], Math.max(idx[to], idx[from] + 1) + 1)
}
export function measure(path: [number, number][]): { km: number; lands: Record<string, number> } {
  let km = 0
  const lands: Record<string, number> = {}
  let land = path.length ? countryAt(path[0][1], path[0][0]) : undefined
  let since = 0
  for (let i = 1; i < path.length; i++) {
    const d = distance(path[i - 1], path[i])
    // Das Land muss nicht an jedem Gleismeter neu bestimmt werden
    if ((since += d) > 0.8 || d > 0.8) {
      land = countryAt((path[i][1] + path[i - 1][1]) / 2, (path[i][0] + path[i - 1][0]) / 2) ?? land
      since = 0
    }
    km += d
    if (land) lands[land] = (lands[land] ?? 0) + d
  }
  // Ein paar hundert Meter jenseits der Grenze sind Ungenauigkeit, kein Besuch
  for (const [k, v] of Object.entries(lands)) if (v < Math.min(2, km * 0.2)) delete lands[k]
  return { km, lands }
}
export function rideOf(l: TripLeg, from = 0, to = l.calls.length - 1, demo?: boolean): Ride {
  const a = l.calls[from]
  const b = l.calls[to]
  const whole = pathOf(l)
  const path = between(whole.path, l.calls, from, to)
  const { km, lands } = measure(path)
  const spot = (c: Call): Spot => ({ name: c.name, lat: c.lat, lon: c.lon, country: c.country, tz: c.tz })
  const dep = (a.dep ?? a.arr)!
  const arr = (b.arr ?? b.dep)!
  for (const c of l.calls.slice(from, to + 1)) if (c.country) lands[c.country] ??= 0
  return {
    id: rideKey(l, a, b), tripId: l.tripId, name: l.line.name, number: l.line.number, category: l.line.category, mode: l.line.mode, operator: l.line.operator, from: spot(a), to: spot(b),
    dep: dep.plan, arr: arr.plan, depLive: dep.live, arrLive: arr.live, km, exact: whole.exact, lands, path: encodePolyline(simplify(path, 0.004), 4), demo: demo || undefined, at: Date.now(),
  }
}
