/** Belgien über iRail: Verspätung je Halt, Gleiswechsel, Störungen und Fahrzeugnummern. */
import type { BoardRow, Coach, Formation, Line, Notice, Trip } from '../../shared/types.ts'
import { load, query } from '../http.ts'
import { iso, localDate } from '../time.ts'
import { focusCall } from './de.ts'
import { overlap } from './merge.ts'
import { type BoardUpdate, digits, type Findings, report, type Source, type StopUpdate } from './types.ts'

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
    const t = (plan?: string, delay?: string, seen = false) => (plan ? { at: iso((+plan + +(delay ?? 0)) * 1000), seen, soft: (!seen && !+(delay ?? 0)) || undefined } : undefined)
    const track = s.platforminfo?.name ?? s.platform
    return {
      name: s.stationinfo?.standardname ?? s.station,
      planArr: i > 0 && s.scheduledArrivalTime ? iso(+s.scheduledArrivalTime * 1000) : undefined,
      planDep: i < list.length - 1 && s.scheduledDepartureTime ? iso(+s.scheduledDepartureTime * 1000) : undefined,
      arr: i > 0 ? t(s.scheduledArrivalTime, s.arrivalDelay, on(s.arrived)) : undefined,
      dep: i < list.length - 1 ? t(s.scheduledDepartureTime, s.departureDelay, on(s.left)) : undefined,
      track: track && track !== '?' ? track : undefined,
      arrCancelled: (i > 0 && on(s.arrivalCanceled ?? s.canceled)) || undefined, depCancelled: (i < list.length - 1 && on(s.departureCanceled ?? s.canceled)) || undefined, extra: on(s.isExtraStop) || undefined,
    }
  })
}
/** iRail trennt "S11994" in die Linie S1 und den Zug 1994. Fehlt die Linie, sucht es einen fremden Zug. */
export const beName = (line: Line) => `${/^S\s?\d+$/.test(line.name) ? line.name.replace(/\s/g, '') : line.category.replace(/\s/g, '') || 'IC'}${line.number}`
export const beNumber = (vehicle: string) => vehicle.match(/^S\d+?(\d{4})$/)?.[1] ?? vehicle.match(/^S\d(\d{3})$/)?.[1] ?? digits(vehicle)

/** Der Zuglauf-Dienst fällt gelegentlich aus. Dann hilft die Tafel am nächsten Halt. */
async function fromBoard(self: Source, trip: Trip, now: number): Promise<Findings | undefined> {
  const f = focusCall(trip.calls, now, ['BE'])
  if (!f) return { report: report('be', 'error') }
  const at = (f.arrivals ? f.call.arr : f.call.dep)!
  const b = await self.board!({ id: f.call.id, name: f.call.name.split(' / ')[0], lat: f.call.lat, lon: f.call.lon, kind: 'stop' }, [{ at } as BoardRow], f.arrivals, now)
  const hit = b?.updates.find((u) => u.number === trip.line.number && Date.parse(u.plan) === Date.parse(at.plan))
  if (!hit?.live) return { report: report('be', 'nomatch', { at: f.call.name }) }
  const live = { at: hit.live, seen: false, soft: hit.soft }
  return {
    report: report('be', 'ok', { at: f.call.name, delay: Math.round((Date.parse(hit.live) - Date.parse(hit.plan)) / 60000), cancelled: hit.cancelled || undefined }),
    updates: [{ name: f.call.name, planDep: f.arrivals ? undefined : hit.plan, planArr: f.arrivals ? hit.plan : undefined, dep: f.arrivals ? undefined : live, arr: f.arrivals ? live : undefined, track: hit.track, arrCancelled: f.arrivals ? hit.cancelled : undefined, depCancelled: f.arrivals ? undefined : hit.cancelled }],
  }
}

type Yes = Flag | boolean | null
interface BeUnit {
  materialNumber?: Flag; materialSubTypeName?: string; materialType?: { parent_type?: string; sub_type?: string }; tractionType?: string; seatsFirstClass?: Flag; seatsSecondClass?: Flag; lengthInMeter?: Flag
  hasToilets?: Yes; hasPrmSection?: Yes; hasBikeSection?: Yes; hasAirco?: Yes; hasFirstClassOutlets?: Yes; hasSecondClassOutlets?: Yes; hasLuggageSection?: Yes; hasPriorityPlaces?: Yes
}
const yes = (f?: Yes) => f === true || String(f) === '1' || f === 'true'
const composition = (line: Line, d: string) => {
  const [y, m, dd] = d.split('-')
  return load<{ composition?: { segments?: { segment?: { origin?: { name?: string }; composition?: { units?: { unit?: BeUnit[] } } }[] } } }>(`${BASE}/composition?${query({ id: beName(line), date: `${dd}${m}${y.slice(2)}`, format: 'json', data: 'all' })}`, { ttl: 600, timeout: 5000 })
}
export function beFormation(units: BeUnit[], station: string): Formation | undefined {
  const coaches = units.map((u): Coach => {
    const first = Number(u.seatsFirstClass ?? 0) || undefined
    const second = Number(u.seatsSecondClass ?? 0) || undefined
    return {
      type: u.tractionType === 'HLE' && !Number(u.seatsSecondClass) && !Number(u.seatsFirstClass) ? 'locomotive' : 'standard', classes: [first && 1, second && 2].filter((x): x is number => !!x), model: u.materialSubTypeName || u.materialType?.parent_type, id: u.materialNumber && String(u.materialNumber) !== '0' ? String(u.materialNumber) : undefined,
      seats: first || second ? { first, second } : undefined, length: Number(u.lengthInMeter) || undefined,
      offers: [yes(u.hasToilets) && 'toilet', yes(u.hasPrmSection) && 'wheelchair', yes(u.hasBikeSection) && 'bike', yes(u.hasAirco) && 'air', (yes(u.hasFirstClassOutlets) || yes(u.hasSecondClassOutlets)) && 'power', yes(u.hasLuggageSection) && 'luggage', yes(u.hasPriorityPlaces) && 'priority'].filter((x): x is string => !!x),
    }
  })
  return coaches.length ? { station, coaches, src: 'be' } : undefined
}

export const belgium: Source = {
  id: 'be',
  countries: ['BE'],
  enabled: () => true,
  async trip(trip, now) {
    if (!trip.line.number) return undefined
    const start = Date.parse((trip.calls[0].dep ?? trip.calls[0].arr)!.plan)
    const whole = load<BeVehicle>(`${BASE}/vehicle?${query({ id: `BE.NMBS.${beName(trip.line)}`, date: day(start), format: 'json', lang: 'de' })}`, { ttl: 30, timeout: 6000 })
    const v = await whole.catch(() => undefined)
    if (!v) return this.board ? fromBoard(this, trip, now) : undefined
    const updates = beUpdates(v)
    if (overlap(trip, updates) < 2) return { report: report('be', 'nomatch') }
    const next = updates.find((u) => (u.dep && Date.parse(u.dep.at) >= now) || (u.arr && Date.parse(u.arr.at) >= now)) ?? updates.at(-1)
    const m = next?.dep ? [next.dep.at, next.planDep] : [next?.arr?.at, next?.planArr]
    return {
      report: report('be', 'ok', { at: next?.name, delay: m[0] && m[1] ? Math.round((Date.parse(m[0]) - Date.parse(m[1])) / 60000) : undefined }),
      updates, vehicles: await this.vehicles!(trip.line, localDate(start, TZ)).catch(() => undefined),
      formation: await composition(trip.line, localDate(start, TZ)).then((c) => {
        const s = c.composition?.segments?.segment?.[0]
        return beFormation(s?.composition?.units?.unit ?? [], s?.origin?.name ?? trip.calls[0].name)
      }).catch(() => undefined),
    }
  },
  async board(station, rows, arrivals, now) {
    const first = rows[0] ? Date.parse(rows[0].at.plan) : now
    if (Math.abs(first - now) > 6 * 3600_000) return undefined
    const uic = station.id.match(/(88\d{5})(?!\d)/)?.[1]
    const time = new Intl.DateTimeFormat('de-BE', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(first).replace(/\D/g, '')
    type Entry = { station: string; time: string; delay: string; vehicle: string; platform?: string; platforminfo?: { name: string; normal: Flag }; canceled: Flag }
    const [data, trouble] = await Promise.all([
      load<{ departures?: { departure?: Entry[] }; arrivals?: { arrival?: Entry[] } }>(
        `${BASE}/liveboard?${query({ id: uic && `BE.NMBS.00${uic}`, station: uic ? undefined : station.name.split(' / ')[0], arrdep: arrivals ? 'arrival' : 'departure', date: day(first), time, format: 'json', lang: 'de' })}`, { ttl: 30, timeout: 7000 }),
      load<{ disturbance?: { title: string; description: string; link?: string; type?: string }[] }>(`${BASE}/disturbances?format=json&lang=de`, { ttl: 300, timeout: 4000 }).catch(() => ({ disturbance: [] })),
    ])
    const list = (arrivals ? data.arrivals?.arrival : data.departures?.departure) ?? []
    return {
      report: report('be', 'ok', { at: station.name }),
      updates: list.map((e): BoardUpdate => {
        const name = e.vehicle.split('.').pop()!
        const track = e.platforminfo?.name ?? e.platform
        return {
          number: beNumber(name), name, other: e.station, plan: iso(+e.time * 1000), live: iso((+e.time + +e.delay) * 1000), soft: !+e.delay || undefined,
          track: track === '?' ? undefined : track, cancelled: on(e.canceled), reasons: [],
        }
      }),
      notices: (trouble.disturbance ?? []).filter((d) => d.type !== 'planned').slice(0, 3).map((d): Notice => ({ title: d.title, text: d.description, url: d.link && /^https?:\/\//.test(d.link) ? d.link : undefined })),
    }
  },
  async vehicles(line, d) {
    const c = await composition(line, d)
    const units = (c.composition?.segments?.segment ?? []).flatMap((s) => s.composition?.units?.unit ?? [])
    return [...new Set(units.map((u) => String(u.materialNumber ?? '')).filter((n) => n && n !== '0'))]
  },
  async ping() {
    await load(`${BASE}/disturbances?format=json&lang=de`, { ttl: 300, timeout: 5000 })
  },
}
