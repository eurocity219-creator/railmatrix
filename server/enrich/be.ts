/** Belgien über iRail: Verspätung je Halt, Gleiswechsel, Störungen und Fahrzeugnummern. */
import type { Notice } from '../../shared/types.ts'
import { load, query } from '../http.ts'
import { iso, localDate } from '../time.ts'
import { type BoardUpdate, digits, report, type Source, type StopUpdate } from './types.ts'

const BASE = 'https://api.irail.be/v1'
const TZ = 'Europe/Brussels'
type Flag = string | number
interface BeStop {
  station: string; stationinfo?: { standardname?: string; name?: string }; platform?: string; platforminfo?: { name: string; normal: Flag }
  scheduledDepartureTime?: string; scheduledArrivalTime?: string; departureDelay?: string; arrivalDelay?: string
  departureCanceled?: Flag; arrivalCanceled?: Flag; canceled?: Flag; left?: Flag; arrived?: Flag; isExtraStop?: Flag
}
export interface BeVehicle { stops?: { stop?: BeStop[] } }
const on = (f?: Flag) => String(f) === '1'
const day = (ms: number) => {
  const [y, m, d] = localDate(ms, TZ).split('-')
  return `${d}${m}${y.slice(2)}`
}

export function beUpdates(v: BeVehicle): StopUpdate[] {
  const list = v.stops?.stop ?? []
  return list.map((s, i) => {
    const t = (plan?: string, delay?: string, seen = false) => (plan ? { at: iso((+plan + +(delay ?? 0)) * 1000), seen } : undefined)
    const track = s.platforminfo?.name ?? s.platform
    return {
      name: s.stationinfo?.standardname ?? s.station,
      planArr: i > 0 && s.scheduledArrivalTime ? iso(+s.scheduledArrivalTime * 1000) : undefined,
      planDep: i < list.length - 1 && s.scheduledDepartureTime ? iso(+s.scheduledDepartureTime * 1000) : undefined,
      arr: i > 0 ? t(s.scheduledArrivalTime, s.arrivalDelay, on(s.arrived)) : undefined,
      dep: i < list.length - 1 ? t(s.scheduledDepartureTime, s.departureDelay, on(s.left)) : undefined,
      track: track && track !== '?' ? track : undefined, cancelled: on(s.canceled) || undefined, extra: on(s.isExtraStop) || undefined,
    }
  })
}
const idOf = (category: string, number: string) => `BE.NMBS.${category.replace(/\s/g, '')}${number}`

export const belgium: Source = {
  id: 'be',
  countries: ['BE'],
  enabled: () => true,
  async trip(trip, now) {
    if (!trip.line.number) return undefined
    const start = Date.parse((trip.calls[0].dep ?? trip.calls[0].arr)!.plan)
    const v = await load<BeVehicle>(`${BASE}/vehicle?${query({ id: idOf(trip.line.category || 'IC', trip.line.number), date: day(start), format: 'json', lang: 'de' })}`, { ttl: 30, timeout: 7000 })
    const updates = beUpdates(v)
    if (!updates.length) return { report: report('be', 'nomatch') }
    const next = updates.find((u) => (u.dep && Date.parse(u.dep.at) >= now) || (u.arr && Date.parse(u.arr.at) >= now)) ?? updates.at(-1)
    const m = next?.dep ? [next.dep.at, next.planDep] : [next?.arr?.at, next?.planArr]
    return {
      report: report('be', 'ok', { at: next?.name, delay: m[0] && m[1] ? Math.round((Date.parse(m[0]) - Date.parse(m[1])) / 60000) : undefined }),
      updates, cancelled: updates.every((u) => u.cancelled),
      vehicles: await this.vehicles!(trip.line.number, localDate(start, TZ), trip.line.category).catch(() => undefined),
    }
  },
  async board(station, rows, arrivals, now) {
    const first = rows[0] ? Date.parse(rows[0].at.plan) : now
    if (Math.abs(first - now) > 6 * 3600_000) return undefined
    const uic = station.id.match(/(88\d{5})/)?.[1]
    const time = new Intl.DateTimeFormat('de-BE', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(first).replace(/\D/g, '')
    type Entry = { station: string; time: string; delay: string; vehicle: string; platform?: string; platforminfo?: { name: string; normal: Flag }; canceled: Flag }
    const [data, trouble] = await Promise.all([
      load<{ departures?: { departure?: Entry[] }; arrivals?: { arrival?: Entry[] } }>(
        `${BASE}/liveboard?${query({ id: uic && `BE.NMBS.00${uic}`, station: uic ? undefined : station.name, arrdep: arrivals ? 'arrival' : 'departure', date: day(first), time, format: 'json', lang: 'de' })}`, { ttl: 30, timeout: 7000 }),
      load<{ disturbance?: { title: string; description: string; link?: string; type?: string }[] }>(`${BASE}/disturbances?format=json&lang=de`, { ttl: 300, timeout: 4000 }).catch(() => ({ disturbance: [] })),
    ])
    const list = (arrivals ? data.arrivals?.arrival : data.departures?.departure) ?? []
    return {
      report: report('be', 'ok', { at: station.name }),
      updates: list.map((e): BoardUpdate => {
        const name = e.vehicle.split('.').pop()!
        const track = e.platforminfo?.name ?? e.platform
        return {
          number: digits(name), name, other: e.station, plan: iso(+e.time * 1000), live: iso((+e.time + +e.delay) * 1000),
          track: track === '?' ? undefined : track, cancelled: on(e.canceled), reasons: [],
        }
      }),
      notices: (trouble.disturbance ?? []).filter((d) => d.type !== 'planned').slice(0, 3).map((d): Notice => ({ title: d.title, text: d.description, url: d.link })),
    }
  },
  async vehicles(number, d, category) {
    const [y, m, dd] = d.split('-')
    interface Unit { materialNumber?: string | number }
    const c = await load<{ composition?: { segments?: { segment?: { composition?: { units?: { unit?: Unit[] } } }[] } } }>(
      `${BASE}/composition?${query({ id: `${category || 'IC'}${number}`, date: `${dd}${m}${y.slice(2)}`, format: 'json' })}`, { ttl: 600, timeout: 5000 })
    const units = (c.composition?.segments?.segment ?? []).flatMap((s) => s.composition?.units?.unit ?? [])
    return [...new Set(units.map((u) => String(u.materialNumber ?? '')).filter((n) => n && n !== '0'))]
  },
  async ping() {
    await load(`${BASE}/disturbances?format=json&lang=de`, { ttl: 300, timeout: 5000 })
  },
}
