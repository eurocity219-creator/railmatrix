/**
 * Großbritannien über "Live Departure Board" (Darwin) vom Rail Data Marketplace. Kostenlos, braucht aber einen Schlüssel:
 * RDM_KEY. Ohne ihn bleibt die Quelle aus. Nennt Prognose, Gleis, Wagenzahl und bei Verspätung oder Ausfall den Grund.
 */
import type { Reason } from '../../shared/types.ts'
import stations from '../data/gb-stations.json' with { type: 'json' }
import { load, query } from '../http.ts'
import { iso } from '../time.ts'
import { focusCall, nearest } from './de.ts'
import { type BoardUpdate, report, sameStop, type Source, type StopUpdate } from './types.ts'

const BASE = () => (process.env.RDM_BASE_URL ?? 'https://api1.raildata.org.uk/1010-live-departure-board-dep1_2/LDBWS/api/20220120').replace(/\/$/, '')
const TZ = 'Europe/London'
interface Point { locationName: string; crs?: string; st?: string; et?: string; at?: string; isCancelled?: boolean }
interface Service {
  std?: string; etd?: string; sta?: string; eta?: string; platform?: string; operator?: string; isCancelled?: boolean
  origin?: { locationName: string }[]; destination?: { locationName: string }[]
  cancelReason?: string | null; delayReason?: string | null; length?: number
  subsequentCallingPoints?: { callingPoint: Point[] }[]; previousCallingPoints?: { callingPoint: Point[] }[]
}
export interface GbBoard { trainServices?: Service[] | null }

/** Die häufigsten Gründe aus Darwin auf Deutsch. Unbekannte bleiben englisch. */
const WHY: [RegExp, string][] = [
  [/signal(l?ing)?( system)? (fault|failure|problem)|fault with the signalling/i, 'Signalstörung'], [/points failure|faulty points/i, 'Weichenstörung'], [/overhead (line|electric)/i, 'Schaden an der Oberleitung'], [/power supply|electrical supply/i, 'Störung der Stromversorgung'],
  [/(shortage|lack) of (train )?(crew|drivers|staff|guards|conductors)|crew (member )?being|driver|member of (train|on-board)/i, 'Fehlendes Personal'], [/broken down train|train (fault|failure)|fault on (a|this) train|fault with (a|this) train|train repairs/i, 'Störung an einem Zug'], [/late (running|arrival).*(incoming|previous|earlier)|earlier (train|service)|knock-on|late running of (a|the|an)/i, 'Verspätung eines anderen Zuges'],
  [/engineering works?|track repairs/i, 'Bauarbeiten'], [/speed restriction/i, 'Langsamfahrstelle'], [/trespass/i, 'Unbefugte Personen auf der Strecke'], [/hit by a train|casualty/i, 'Unfall mit Personenschaden'], [/emergency services|police/i, 'Einsatz von Rettung oder Polizei'], [/ill(ness)?|medical/i, 'Notarzteinsatz'],
  [/flood/i, 'Überschwemmung'], [/snow|ice\b|winter/i, 'Schnee und Eis'], [/wind|storm/i, 'Sturm'], [/heat|high temperature/i, 'Hitze'], [/leaves|slippery|adhesion/i, 'Rutschige Gleise'], [/tree/i, 'Baum auf der Strecke'], [/landslip/i, 'Erdrutsch'], [/animal|cattle|sheep/i, 'Tiere auf der Strecke'],
  [/level crossing/i, 'Störung an einem Bahnübergang'], [/bridge.*(hit|struck)|vehicle.*bridge/i, 'Fahrzeug gegen Brücke'], [/congestion|busy/i, 'Dichter Zugverkehr'], [/strike|industrial action/i, 'Streik'], [/vandal|theft/i, 'Vandalismus oder Diebstahl'], [/fire/i, 'Brand an der Strecke'],
]
export function gbReason(text?: string | null): Reason[] {
  if (!text) return []
  const en = text.replace(/^this (train|service) (has been|was|will be|is being) (delayed|cancelled)( by| because of| due to)?\s*/i, '').replace(/^\w/, (c) => c.toUpperCase()).replace(/\.$/, '')
  return [{ text: WHY.find(([r]) => r.test(text))?.[1] ?? en, textEn: en, detail: undefined, src: 'gb', kind: 'delay' }]
}
const hhmm = (s?: string) => (s && /^\d\d:\d\d/.test(s) ? s.slice(0, 5) : undefined)
/** "On time" heißt: Darwin verfolgt den Zug und erwartet ihn pünktlich. "Delayed" nennt keine Zeit. */
const expected = (plan: string, e: string | undefined, near: number) => (/^on time$/i.test(e ?? '') ? iso(nearest(plan, near, TZ)) : hhmm(e) ? iso(nearest(hhmm(e)!, near, TZ)) : undefined)

export function gbUpdates(b: GbBoard, arrivals: boolean, near: number): (BoardUpdate & { service: Service })[] {
  return (b.trainServices ?? []).flatMap((s) => {
    const plan = hhmm(arrivals ? s.sta : s.std)
    if (!plan) return []
    const e = arrivals ? s.eta : s.etd
    const cancelled = !!s.isCancelled || /^cancelled$/i.test(e ?? '')
    return [{
      plan: iso(nearest(plan, near, TZ)), live: cancelled ? undefined : expected(plan, e, near), other: (arrivals ? s.origin : s.destination)?.[0]?.locationName,
      track: s.platform ?? undefined, cancelled, reasons: gbReason(cancelled ? s.cancelReason ?? s.delayReason : s.delayReason), service: s,
    }]
  })
}
export function gbStops(s: Service, near: number): StopUpdate[] {
  return (s.subsequentCallingPoints ?? []).flatMap((l) => l.callingPoint).flatMap((p) => {
    const plan = hhmm(p.st)
    if (!plan) return []
    const seen = /^on time$/i.test(p.at ?? '') || !!hhmm(p.at)
    const at = expected(plan, seen ? p.at : p.et, near)
    // Darwin nennt je Halt nur eine Zeit: die Abfahrt, am Ziel die Ankunft
    return [{ name: p.locationName, planDep: iso(nearest(plan, near, TZ)), planArr: iso(nearest(plan, near, TZ)), dep: at ? { at, seen } : undefined, arr: undefined, cancelled: p.isCancelled || /^cancelled$/i.test(p.et ?? '') || undefined }]
  })
}
export function crsFor(lat: number, lon: number): string | undefined {
  let best: string | undefined
  let gap = 0.6
  for (const [crs, , la, lo] of stations as [string, string, number, number][]) {
    if (Math.abs(la - lat) > 0.02 || Math.abs(lo - lon) > 0.03) continue
    const d = Math.hypot((la - lat) * 111.2, (lo - lon) * 111.2 * Math.cos((lat * Math.PI) / 180))
    if (d < gap) {
      gap = d
      best = crs
    }
  }
  return best
}
const ask = (crs: string, arrivals: boolean, offset: number, window: number) =>
  load<GbBoard>(`${BASE()}/${arrivals ? 'GetArrBoardWithDetails' : 'GetDepBoardWithDetails'}/${crs}?${query({ numRows: 40, timeOffset: offset, timeWindow: window })}`, { ttl: 30, timeout: 7000, headers: { 'x-apikey': process.env.RDM_KEY! } })

export const britain: Source = {
  id: 'gb',
  countries: ['GB'],
  enabled: () => !!process.env.RDM_KEY,
  async trip(trip, now) {
    const f = focusCall(trip.calls, now, ['GB'])
    if (!f) return undefined
    const plan = Date.parse((f.arrivals ? f.call.arr : f.call.dep)!.plan)
    const offset = Math.round((plan - now) / 60_000) - 3
    // Die Tafel blickt zwei Stunden voraus und eine zurück
    if (offset > 115 || offset < -118) return undefined
    const crs = crsFor(f.call.lat, f.call.lon)
    if (!crs) return undefined
    const end = (f.arrivals ? trip.origin : trip.destination)?.name ?? ''
    const same = gbUpdates(await ask(crs, f.arrivals, offset, 10), f.arrivals, plan).filter((u) => Date.parse(u.plan) === plan)
    const hit = same.find((u) => u.other && sameStop(u.other, end)) ?? (same.length === 1 ? same[0] : undefined)
    if (!hit) return { report: report('gb', 'nomatch', { at: f.call.name }) }
    const live = hit.live ? { at: hit.live, seen: false } : undefined
    const here: StopUpdate = { name: f.call.name, planArr: f.arrivals ? hit.plan : undefined, planDep: f.arrivals ? undefined : hit.plan, [f.arrivals ? 'arr' : 'dep']: live, track: hit.track, arrCancelled: f.arrivals ? hit.cancelled : undefined, depCancelled: f.arrivals ? undefined : hit.cancelled }
    return {
      report: report('gb', 'ok', { at: f.call.name, cancelled: hit.cancelled || undefined, delay: hit.live ? Math.round((Date.parse(hit.live) - plan) / 60_000) : undefined }),
      reasons: hit.reasons, updates: [here, ...gbStops(hit.service, plan)],
    }
  },
  async board(station, rows, arrivals, now) {
    const first = rows[0] ? Date.parse(rows[0].at.plan) : now
    if (Math.abs(first - now) > 90 * 60_000) return undefined
    const crs = crsFor(station.lat, station.lon)
    if (!crs) return undefined
    return { report: report('gb', 'ok', { at: station.name }), updates: gbUpdates(await ask(crs, arrivals, -5, 120), arrivals, now) }
  },
  async ping() {
    await ask('KGX', false, 0, 10)
  },
}
