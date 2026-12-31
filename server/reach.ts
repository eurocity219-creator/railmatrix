/** Wie weit komme ich? Alle Bahnhöfe, die ab einem Ort in einer bestimmten Zeit erreichbar sind. */
import type { Reach, ReachSpot } from '../shared/types.ts'
import { load, query, remember, UpstreamError } from './http.ts'
import { RAIL, tidy } from './motis.ts'

const BASE = 'https://api.transitous.org'
interface Raw { all?: { place?: { name: string; lat: number; lon: number }; duration?: number; k?: number }[] }

/** Der Server begrenzt die Reisezeit. Die Grenze steht in seiner Konfiguration. */
const limit = () => remember('reach-limit', 86_400, async () => {
  const c = await load<{ serverConfig?: { maxOneToAllTravelTimeLimit?: number } }>(`${BASE}/api/v1/map/initial`, { ttl: 86_400, timeout: 6000 })
  return c.serverConfig?.maxOneToAllTravelTimeLimit ?? 90
})

/** arrive: Von wo komme ich bis zu dieser Zeit hierher? */
export async function reach(at: string, time: string, minutes: number, arrive = false): Promise<Reach> {
  const max = await limit().catch(() => 90)
  const ask = Math.min(minutes, max)
  const raw = await load<Raw>(`${BASE}/api/v1/one-to-all?${query({ one: at, time, maxTravelTime: ask, transitModes: RAIL, arriveBy: arrive, maxPreTransitTime: 900, minTransferTime: 5 })}`, { ttl: 3600, timeout: 25_000 })
  if (!raw.all?.length) throw new UpstreamError('not_found', 'Von hier ist nichts erreichbar')
  return { limit: ask, max, spots: thin(raw.all.flatMap((r): ReachSpot[] => (r.place && r.duration !== undefined ? [{ name: tidy(r.place.name), lat: r.place.lat, lon: r.place.lon, minutes: r.duration, trains: r.k ?? 1 }] : []))), time }
}

/** Jeder Bahnsteig und jeder Datensatz zählt einzeln. Übrig bleibt je Ort der schnellste Eintrag. */
export function thin(list: ReachSpot[], cap = 6000): ReachSpot[] {
  const best = new Map<string, ReachSpot>()
  for (const s of list) {
    const key = `${Math.round(s.lat * 70)},${Math.round(s.lon * 50)}`
    const old = best.get(key)
    if (!old || s.minutes < old.minutes) best.set(key, { ...s, lat: +s.lat.toFixed(4), lon: +s.lon.toFixed(4) })
  }
  return [...best.values()].sort((a, b) => a.minutes - b.minutes).slice(0, cap)
}

/**
 * Reine Fahrzeit statt Fahrzeit samt Warten auf den ersten Zug: Mehrere Startzeiten fragen und je Ort die kürzeste nehmen.
 * Fällt eine Anfrage aus, zählen die übrigen.
 */
export async function reachBest(at: string, times: string[], minutes: number, arrive = false): Promise<Reach> {
  const good: Reach[] = []
  let bad: unknown
  // Höchstens zwei zugleich: Der Dienst ist gemeinnützig und bremst Stöße aus
  for (let i = 0; i < times.length; i += 2) {
    const pair = await Promise.allSettled(times.slice(i, i + 2).map((t) => reach(at, t, minutes, arrive).catch(async (e) => {
      if (!(e instanceof UpstreamError) || e.kind !== 'busy') throw e
      await new Promise((r) => setTimeout(r, 1500))
      return reach(at, t, minutes, arrive)
    })))
    for (const r of pair) if (r.status === 'fulfilled') good.push(r.value); else bad = r.reason
  }
  if (!good.length) throw bad
  return { ...good[0], spots: thin(good.flatMap((r) => r.spots)) }
}
