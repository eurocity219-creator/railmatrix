/** Irland über die offene Echtzeit-Schnittstelle von Irish Rail (Iarnród Éireann), ohne Schlüssel. Antwortet in XML. */
import { load, query } from '../http.ts'
import { iso } from '../time.ts'
import { focusCall, nearest } from './de.ts'
import { overlap } from './merge.ts'
import { type BoardUpdate, digits, report, sameStop, type Source, type StopUpdate } from './types.ts'

const BASE = 'https://api.irishrail.ie/realtime/realtime.asmx'
const TZ = 'Europe/Dublin'
type Row = Record<string, string>

/** Flaches XML: eine Liste gleicher Elemente mit einfachen Feldern */
export function parseRows(xml: string, tag: string): Row[] {
  return [...xml.matchAll(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, 'g'))].map(([, body]) => {
    const row: Row = {}
    for (const [, k, v] of body.matchAll(/<(\w+)>([^<]*)<\/\1>/g)) row[k.toLowerCase()] = v.replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").trim()
    return row
  })
}
const call = (method: string, params: Record<string, string | number>, tag: string, ttl: number) =>
  load<string>(`${BASE}/${method}?${query(params)}`, { ttl, timeout: 7000, as: 'text' }).then((x) => parseRows(x, tag))

async function codeFor(lat: number, lon: number): Promise<string | undefined> {
  const all = await call('getAllStationsXML', {}, 'objStation', 86_400)
  let best: string | undefined
  let gap = 0.8
  for (const s of all) {
    const d = Math.hypot((+s.stationlatitude - lat) * 111.2, (+s.stationlongitude - lon) * 111.2 * Math.cos((lat * Math.PI) / 180))
    if (d < gap) {
      gap = d
      best = s.stationcode
    }
  }
  return best
}

const clock = (s?: string) => (s && /^\d\d:\d\d/.test(s) && !/^00:00(:00)?$/.test(s) ? s.slice(0, 5) : undefined)
export function ieBoard(rows: Row[], arrivals: boolean, near: number): (BoardUpdate & { code: string; date: string })[] {
  return rows.flatMap((r) => {
    const plan = clock(arrivals ? r.scharrival : r.schdepart)
    if (!plan) return []
    const at = nearest(plan, near, TZ)
    const late = Number(r.late)
    const running = !/no information/i.test(r.status ?? '')
    return [{
      number: digits(r.traincode), name: r.traintype, other: arrivals ? r.origin : r.destination, plan: iso(at), code: r.traincode, date: r.traindate,
      live: Number.isFinite(late) ? iso(at + late * 60_000) : undefined, soft: (!late && !running) || undefined, reasons: [],
    }]
  })
}
export function ieMovements(rows: Row[], near: number): StopUpdate[] {
  // "T" sind Durchfahrten, die sehen Fahrgäste nicht
  return rows.filter((r) => r.locationtype !== 'T').map((r, i, all) => {
    const at = (s?: string) => (clock(s) ? iso(nearest(clock(s)!, near, TZ)) : undefined)
    const live = (seen?: string, expected?: string) => (at(seen) ? { at: at(seen)!, seen: true } : at(expected) ? { at: at(expected)!, seen: false } : undefined)
    return {
      name: r.locationfullname, planArr: i ? at(r.scheduledarrival) : undefined, planDep: i < all.length - 1 ? at(r.scheduleddeparture) : undefined,
      arr: i ? live(r.arrival, r.expectedarrival) : undefined, dep: i < all.length - 1 ? live(r.departure, r.expecteddeparture) : undefined,
    }
  })
}

export const ireland: Source = {
  id: 'ie',
  countries: ['IE'],
  enabled: () => true,
  async trip(trip, now) {
    const f = focusCall(trip.calls, now, ['IE'])
    if (!f) return undefined
    const at = (f.arrivals ? f.call.arr : f.call.dep)!
    const plan = Date.parse(at.plan)
    // Die Schnittstelle blickt höchstens 90 Minuten voraus
    if (plan - now > 85 * 60_000) return undefined
    const code = await codeFor(f.call.lat, f.call.lon)
    if (!code) return undefined
    const rows = ieBoard(await call('getStationDataByCodeXML_WithNumMins', { StationCode: code, NumMins: 90 }, 'objStationData', 25), f.arrivals, plan)
    const end = (f.arrivals ? trip.origin : trip.destination)?.name ?? ''
    const hit = rows.find((r) => Math.abs(Date.parse(r.plan) - plan) <= 60_000 && r.other && sameStop(r.other, end)) ?? rows.find((r) => r.number && r.number === trip.line.number && Math.abs(Date.parse(r.plan) - plan) <= 60_000)
    if (!hit) return { report: report('ie', 'nomatch', { at: f.call.name }) }
    const moves = ieMovements(await call('getTrainMovementsXML', { TrainId: hit.code, TrainDate: hit.date }, 'objTrainMovements', 25).catch(() => []), plan)
    const single: StopUpdate = { name: f.call.name, planArr: f.arrivals ? hit.plan : undefined, planDep: f.arrivals ? undefined : hit.plan, [f.arrivals ? 'arr' : 'dep']: hit.live && { at: hit.live, seen: false, soft: hit.soft } }
    const list = overlap(trip, moves) >= 2 ? moves.filter((m) => m.arr?.seen || m.dep?.seen) : []
    return {
      report: report('ie', 'ok', { at: f.call.name, delay: hit.live && !hit.soft ? Math.round((Date.parse(hit.live) - Date.parse(hit.plan)) / 60_000) : undefined }),
      updates: [...list, single],
    }
  },
  async board(station, rows, arrivals, now) {
    const first = rows[0] ? Date.parse(rows[0].at.plan) : now
    if (first - now > 80 * 60_000 || now - first > 3600_000) return undefined
    const code = await codeFor(station.lat, station.lon)
    if (!code) return undefined
    return { report: report('ie', 'ok', { at: station.name }), updates: ieBoard(await call('getStationDataByCodeXML_WithNumMins', { StationCode: code, NumMins: 90 }, 'objStationData', 25), arrivals, now) }
  },
  async ping() {
    await call('getStationDataByCodeXML_WithNumMins', { StationCode: 'CNLLY', NumMins: 5 }, 'objStationData', 60)
  },
}
