/** Schweiz über transport.opendata.ch: Prognosen, Auslastung und Wagenreihung, ohne Schlüssel. */
import type { Coach, Formation } from '../../shared/types.ts'
import { load, query } from '../http.ts'
import { iso, localDate } from '../time.ts'
import { type BoardUpdate, digits, report, serviceDay, type Source, type StopUpdate } from './types.ts'

const BASE = 'https://transport.opendata.ch/v1'
const TZ = 'Europe/Zurich'

interface ChStop {
  station?: { id?: string; name?: string }
  arrival?: string | null; departure?: string | null; delay?: number | null; platform?: string | null
  prognosis?: { platform?: string | null; arrival?: string | null; departure?: string | null; capacity1st?: number | null; capacity2nd?: number | null }
}
export interface ChTrip {
  name?: string; category?: string; number?: string; operator?: string; to?: string; passList?: ChStop[]
  trip?: { id: string; date: string } | null; cancelled?: boolean
}
interface ChFormation {
  status: string
  stops: { station?: { name?: string }; platform?: string | null; coaches: { number?: string | null; type: string; classes: number[]; sector?: string | null; offers: string[]; closed?: boolean }[] }[]
}

const utc = (s?: string | null) => (s ? iso(Date.parse(s.replace(/([+-]\d\d)(\d\d)$/, '$1:$2'))) : undefined)

export function chUpdates(t: ChTrip, now: number): StopUpdate[] {
  return (t.passList ?? []).map((s) => {
    const p = s.prognosis ?? {}
    const seen = (x?: string) => !!x && Date.parse(x) < now
    const arr = utc(p.arrival)
    const dep = utc(p.departure)
    return {
      name: s.station?.name, planArr: utc(s.arrival), planDep: utc(s.departure),
      arr: arr ? { at: arr, seen: seen(arr) } : undefined, dep: dep ? { at: dep, seen: seen(dep) } : undefined,
      track: p.platform ?? undefined, planTrack: s.platform ?? undefined,
      load: p.capacity1st || p.capacity2nd ? { first: p.capacity1st ?? undefined, second: p.capacity2nd ?? undefined } : undefined,
    }
  })
}

async function formation(t: ChTrip): Promise<Formation | undefined> {
  if (!t.trip) return undefined
  const f = await load<ChFormation>(`${BASE}/formation?${query({ id: t.trip.id, date: t.trip.date })}`, { ttl: 300, timeout: 5000 })
  const stop = f.status === 'available' ? f.stops.find((s) => s.coaches.length) : undefined
  if (!stop) return undefined
  return {
    station: stop.station?.name ?? '', track: stop.platform ?? undefined, src: 'ch',
    coaches: stop.coaches.filter((c) => c.type !== 'parked').map((c): Coach => ({
      number: c.number ?? undefined, type: c.type, classes: c.classes, sector: c.sector ?? undefined, offers: c.offers, closed: c.closed || undefined,
    })),
  }
}

export const switzerland: Source = {
  id: 'ch',
  countries: ['CH', 'LI'],
  enabled: () => true,
  async trip(trip, now) {
    const number = trip.line.number
    if (!number) return undefined
    const start = Date.parse(trip.calls[0].dep?.plan ?? trip.calls[0].arr!.plan)
    const data = await load<{ trips?: ChTrip[] }>(`${BASE}/trip?${query({ number, date: serviceDay(trip.tripId) ?? localDate(start, TZ) })}`, { ttl: 30, timeout: 7000 })
    const plans = new Set(trip.calls.flatMap((c) => [c.arr?.plan, c.dep?.plan]).filter(Boolean).map((t) => iso(Date.parse(t!))))
    const scored = (data.trips ?? []).map((t) => {
      const updates = chUpdates(t, now)
      return { t, updates, hits: updates.filter((u) => (u.planDep && plans.has(u.planDep)) || (u.planArr && plans.has(u.planArr))).length }
    }).sort((a, b) => b.hits - a.hits)
    const best = scored[0]
    if (!best || best.hits < 2) return { report: report('ch', 'nomatch') }
    const live = best.updates.find((u) => (u.dep && !u.dep.seen) || (u.arr && !u.arr.seen)) ?? best.updates.findLast((u) => u.arr || u.dep)
    const m = live?.dep ? { l: live.dep.at, p: live.planDep } : { l: live?.arr?.at, p: live?.planArr }
    return {
      report: report('ch', 'ok', {
        at: live?.name, delay: m.l && m.p ? Math.round((Date.parse(m.l) - Date.parse(m.p)) / 60000) : undefined, cancelled: best.t.cancelled || undefined,
      }),
      updates: best.updates, cancelled: best.t.cancelled,
      formation: await formation(best.t).catch(() => undefined),
    }
  },
  async board(station, rows, arrivals, now) {
    const first = rows[0] ? Date.parse(rows[0].at.plan) : now
    if (first - now > 6 * 3600_000 || now - first > 3600_000) return undefined
    const uic = station.id.match(/(85\d{5})/)?.[1]
    const [y, mo, d, h, mi] = new Intl.DateTimeFormat('sv-SE', { timeZone: TZ, dateStyle: 'short', timeStyle: 'short' }).format(first).split(/[- :]/)
    const data = await load<{ stationboard?: (ChTrip & { stop: ChStop })[] }>(
      `${BASE}/stationboard?${query({ id: uic, station: uic ? undefined : station.name, limit: 60, type: arrivals ? 'arrival' : 'departure', datetime: `${y}-${mo}-${d} ${h}:${mi}` })}`,
      { ttl: 30, timeout: 7000 })
    const updates = (data.stationboard ?? []).flatMap((r): BoardUpdate[] => {
      const plan = utc(arrivals ? r.stop.arrival : r.stop.departure)
      if (!plan) return []
      return [{
        number: digits(r.name), name: `${r.category ?? ''}${r.number ?? ''}`, category: r.category, other: r.to, plan,
        live: utc(arrivals ? r.stop.prognosis?.arrival : r.stop.prognosis?.departure),
        track: r.stop.prognosis?.platform ?? undefined, planTrack: r.stop.platform ?? undefined, reasons: [],
      }]
    })
    return { report: report('ch', 'ok', { at: station.name }), updates }
  },
  async ping() {
    await load(`${BASE}/locations?query=Bern`, { ttl: 60, timeout: 5000 })
  },
}
