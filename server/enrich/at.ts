/**
 * Österreich über "VAO Start" (HAFAS ReST). Der Zugang braucht einen unterschriebenen Vertrag;
 * ohne VAO_ACCESS_ID und VAO_BASE_URL bleibt diese Quelle aus. Erlaubt sind 100 Abrufe am Tag,
 * deshalb wird nur für einen geöffneten Zug und nur kurz vor der Fahrt gefragt.
 */
import type { Reason } from '../../shared/types.ts'
import { load, query } from '../http.ts'
import { iso, localDate, localTime, localToUtc } from '../time.ts'
import { focusCall, matches } from './de.ts'
import { type BoardUpdate, digits, report, type Source } from './types.ts'

const TZ = 'Europe/Vienna'
const DAILY = 90
let spent = { day: '', n: 0 }
function allowed(): boolean {
  const day = localDate(Date.now(), TZ)
  if (spent.day !== day) spent = { day, n: 0 }
  return spent.n++ < DAILY
}
interface VaoEntry {
  name: string; date: string; time: string; rtDate?: string; rtTime?: string; track?: string; rtTrack?: string
  direction?: string; origin?: string; cancelled?: boolean
  Messages?: { Message?: { head?: string; text?: string }[] }
}
const at = (d: string, t: string) => {
  const [y, m, dd] = d.split('-').map(Number)
  const [h, mi] = t.split(':').map(Number)
  return iso(localToUtc(y, m, dd, h, mi, TZ))
}
export function vaoUpdates(list: VaoEntry[]): BoardUpdate[] {
  return list.map((e) => ({
    number: digits(e.name.match(/\d+(?!.*\d)/)?.[0]), name: e.name.replace(/\s*\(.*$/, ''), other: e.direction ?? e.origin,
    plan: at(e.date, e.time), live: e.rtTime ? at(e.rtDate ?? e.date, e.rtTime) : undefined,
    track: e.rtTrack ?? e.track, planTrack: e.track, cancelled: !!e.cancelled,
    reasons: (e.Messages?.Message ?? []).slice(0, 3).flatMap((m): Reason[] => (m.head || m.text ? [{ text: (m.head || m.text)!, src: 'at', kind: 'info' }] : [])),
  }))
}

export const austria: Source = {
  id: 'at',
  countries: ['AT'],
  enabled: () => !!(process.env.VAO_ACCESS_ID && process.env.VAO_BASE_URL),
  async trip(trip, now) {
    const f = focusCall(trip.calls, now, ['AT'])
    if (!f) return undefined
    if (!allowed()) return { report: report('at', 'error', { detail: 'Tageskontingent aufgebraucht' }) }
    const plan = Date.parse((f.arrivals ? f.call.arr : f.call.dep)!.plan)
    const base = process.env.VAO_BASE_URL!.replace(/\/$/, '')
    const auth = { accessId: process.env.VAO_ACCESS_ID, format: 'json', lang: 'de' }
    const near = await load<{ stopLocationOrCoordLocation?: { StopLocation?: { extId: string } }[] }>(
      `${base}/location.nearbystops?${query({ ...auth, originCoordLat: f.call.lat, originCoordLong: f.call.lon, maxNo: 1, r: 800 })}`, { ttl: 86_400, timeout: 6000 })
    const ext = near.stopLocationOrCoordLocation?.[0]?.StopLocation?.extId
    if (!ext) return { report: report('at', 'nomatch') }
    const data = await load<{ Departure?: VaoEntry[]; Arrival?: VaoEntry[] }>(
      `${base}/${f.arrivals ? 'arrivalBoard' : 'departureBoard'}?${query({ ...auth, extId: ext, date: localDate(plan, TZ), time: localTime(plan, TZ), duration: 5 })}`, { ttl: 60, timeout: 7000 })
    const hit = vaoUpdates((f.arrivals ? data.Arrival : data.Departure) ?? []).find((u) => Date.parse(u.plan) === plan && matches(u, trip.line.number, trip.line.name))
    if (!hit) return { report: report('at', 'nomatch', { at: f.call.name }) }
    const live = hit.live ? { at: hit.live, seen: false } : undefined
    return {
      report: report('at', 'ok', { at: f.call.name, cancelled: hit.cancelled || undefined, delay: hit.live ? Math.round((Date.parse(hit.live) - plan) / 60000) : undefined }),
      reasons: hit.reasons,
      updates: [{ name: f.call.name, planDep: f.arrivals ? undefined : hit.plan, planArr: f.arrivals ? hit.plan : undefined, dep: f.arrivals ? undefined : live, arr: f.arrivals ? live : undefined, track: hit.track, planTrack: hit.planTrack, arrCancelled: f.arrivals ? hit.cancelled : undefined, depCancelled: f.arrivals ? undefined : hit.cancelled }],
    }
  },
}
