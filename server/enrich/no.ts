/** Norwegen über Entur (Journey Planner v3, NLOD): Ist-Zeiten und Störungsmeldungen. */
import type { Notice, Reason } from '../../shared/types.ts'
import { load } from '../http.ts'
import { iso, localDate } from '../time.ts'
import { overlap } from './merge.ts'
import { type BoardUpdate, report, serviceDay, type Source, type StopUpdate } from './types.ts'

const URL_ = 'https://api.entur.io/journey-planner/v3/graphql'
interface Multi { value: string; language?: string }
interface NoCall {
  quay?: { publicCode?: string; name?: string }
  aimedArrivalTime: string; expectedArrivalTime?: string; actualArrivalTime?: string
  aimedDepartureTime: string; expectedDepartureTime?: string; actualDepartureTime?: string
  realtime: boolean; cancellation: boolean
}
interface NoSituation { summary?: Multi[]; description?: Multi[] }
export interface NoJourney { estimatedCalls?: NoCall[]; situations?: NoSituation[] }

const gql = <T>(q: string, ttl: number) =>
  load<{ data?: T }>(URL_, { ttl, timeout: 7000, body: JSON.stringify({ query: q }), headers: { 'Content-Type': 'application/json', 'ET-Client-Name': 'railmatrix-app' } })

export function noUpdates(j: NoJourney): StopUpdate[] {
  return (j.estimatedCalls ?? []).map((c, i, all) => {
    const t = (expected?: string, actual?: string) =>
      c.realtime && (actual || expected) ? { at: iso(Date.parse((actual ?? expected)!)), seen: !!actual } : undefined
    return {
      name: c.quay?.name, track: c.quay?.publicCode, cancelled: c.cancellation || undefined,
      planArr: i > 0 ? iso(Date.parse(c.aimedArrivalTime)) : undefined, planDep: i < all.length - 1 ? iso(Date.parse(c.aimedDepartureTime)) : undefined,
      arr: i > 0 ? t(c.expectedArrivalTime, c.actualArrivalTime) : undefined, dep: i < all.length - 1 ? t(c.expectedDepartureTime, c.actualDepartureTime) : undefined,
    }
  })
}
/** Nur wenn die Meldung von Verspätung oder Ausfall spricht, ist sie ein Grund. Ein defekter Aufzug ist keiner. */
const isCause = (s: string) => /forsink|innstil|kansell|delay|cancel|signalfeil|feil på (tog|signal|spor|kontakt|strøm|infra)|sporveksel|kontaktledning|avspor|ras\b|flom|personpåkjør/i.test(s) && !/heis|rulletrapp|toalett|venterom|parkering|elevator|escalator|toilet/i.test(s)
const say = (m?: Multi[], lang = 'no') => (m?.find((x) => x.language?.startsWith(lang)) ?? m?.[0])?.value

function toReason(s: NoSituation): Reason[] {
  const text = say(s.summary) ?? say(s.description)
  if (!text) return []
  const all = [...(s.summary ?? []), ...(s.description ?? [])].map((m) => m.value).join(' ')
  // Norwegisch hilft hier kaum jemandem, Englisch schon
  return [{ text: say(s.summary, 'en') ?? say(s.description, 'en') ?? text, textEn: say(s.summary, 'en') ?? say(s.description, 'en'), src: 'no', kind: isCause(all) ? 'delay' : 'info' }]
}

export const norway: Source = {
  id: 'no',
  countries: ['NO'],
  enabled: () => true,
  async trip(trip) {
    const id = trip.tripId.match(/([A-Z]{3}:ServiceJourney:[\w-]+)/)?.[1]
    if (!id) return undefined
    const day = serviceDay(trip.tripId) ?? localDate(Date.parse((trip.calls[0].dep ?? trip.calls[0].arr)!.plan), 'Europe/Oslo')
    const res = await gql<{ serviceJourney?: NoJourney }>(
      `{serviceJourney(id:"${id}"){situations{summary{value language}description{value language}}estimatedCalls(date:"${day}"){quay{publicCode name}aimedArrivalTime expectedArrivalTime actualArrivalTime aimedDepartureTime expectedDepartureTime actualDepartureTime realtime cancellation}}}`, 20)
    const j = res.data?.serviceJourney
    if (!j?.estimatedCalls?.length) return { report: report('no', 'nomatch') }
    const updates = noUpdates(j)
    if (!overlap(trip, updates)) return { report: report('no', 'nomatch') }
    const next = updates.find((u) => (u.dep && !u.dep.seen) || (u.arr && !u.arr.seen))
    const m = next?.dep ? [next.dep.at, next.planDep] : [next?.arr?.at, next?.planArr]
    const reasons = (j.situations ?? []).slice(0, 4).flatMap(toReason).filter((r) => r.kind === 'delay')
    const notices = (j.situations ?? []).slice(0, 4).flatMap((s): Notice[] => {
      const title = say(s.summary) ?? say(s.description)
      return title ? [{ title, text: s.summary?.length ? say(s.description) : undefined }] : []
    })
    return {
      report: report('no', 'ok', { at: next?.name, delay: m[0] && m[1] ? Math.round((Date.parse(m[0]) - Date.parse(m[1])) / 60000) : undefined }),
      updates, reasons, notices, cancelled: j.estimatedCalls.every((c) => c.cancellation),
    }
  },
  async board(station, rows, arrivals, now) {
    const id = station.id.match(/(NSR:StopPlace:\d+)/)?.[1]
    const first = rows[0] ? Date.parse(rows[0].at.plan) : now
    if (!id || first - now > 6 * 3600_000 || now - first > 3600_000) return undefined
    interface Entry extends NoCall { serviceJourney?: { id: string }; situations?: NoSituation[] }
    const res = await gql<{ stopPlace?: { estimatedCalls?: Entry[] } }>(
      `{stopPlace(id:"${id}"){estimatedCalls(startTime:"${iso(first - 600_000)}",timeRange:14400,numberOfDepartures:80,arrivalDeparture:${arrivals ? 'arrivals' : 'departures'},includeCancelledTrips:true,whiteListedModes:[rail]){aimedArrivalTime expectedArrivalTime actualArrivalTime aimedDepartureTime expectedDepartureTime actualDepartureTime realtime cancellation quay{publicCode name}serviceJourney{id}situations{summary{value language}description{value language}}}}}`, 25)
    const updates = (res.data?.stopPlace?.estimatedCalls ?? []).map((c): BoardUpdate => {
      const live = arrivals ? c.actualArrivalTime ?? c.expectedArrivalTime : c.actualDepartureTime ?? c.expectedDepartureTime
      return {
        key: c.serviceJourney?.id, plan: iso(Date.parse(arrivals ? c.aimedArrivalTime : c.aimedDepartureTime)), live: c.realtime && live ? iso(Date.parse(live)) : undefined,
        track: c.quay?.publicCode, cancelled: c.cancellation,
        reasons: (c.situations ?? []).slice(0, 3).flatMap(toReason),
      }
    })
    return { report: report('no', 'ok', { at: station.name }), updates }
  },
  async ping() {
    await gql('{authorities{id}}', 60)
  },
}
