/** Norwegen über Entur (Journey Planner v3, NLOD): Ist-Zeiten und Störungsmeldungen. */
import type { Reason } from '../../shared/types.ts'
import { load } from '../http.ts'
import { iso, localDate } from '../time.ts'
import { report, type Source, type StopUpdate } from './types.ts'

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
const say = (m?: Multi[], lang = 'no') => (m?.find((x) => x.language?.startsWith(lang)) ?? m?.[0])?.value

export const norway: Source = {
  id: 'no',
  countries: ['NO'],
  enabled: () => true,
  async trip(trip) {
    const id = trip.tripId.match(/([A-Z]{3}:ServiceJourney:[\w-]+)/)?.[1]
    if (!id) return undefined
    const day = localDate(Date.parse((trip.calls[0].dep ?? trip.calls[0].arr)!.plan), 'Europe/Oslo')
    const res = await gql<{ serviceJourney?: NoJourney }>(
      `{serviceJourney(id:"${id}"){situations{summary{value language}description{value language}}estimatedCalls(date:"${day}"){quay{publicCode name}aimedArrivalTime expectedArrivalTime actualArrivalTime aimedDepartureTime expectedDepartureTime actualDepartureTime realtime cancellation}}}`, 20)
    const j = res.data?.serviceJourney
    if (!j?.estimatedCalls?.length) return { report: report('no', 'nomatch') }
    const updates = noUpdates(j)
    const next = updates.find((u) => (u.dep && !u.dep.seen) || (u.arr && !u.arr.seen))
    const m = next?.dep ? [next.dep.at, next.planDep] : [next?.arr?.at, next?.planArr]
    const reasons = (j.situations ?? []).slice(0, 3).flatMap((s): Reason[] => {
      const text = say(s.summary) ?? say(s.description)
      return text ? [{ text, textEn: say(s.summary, 'en') ?? say(s.description, 'en'), src: 'no', kind: 'info' }] : []
    })
    return {
      report: report('no', 'ok', { at: next?.name, delay: m[0] && m[1] ? Math.round((Date.parse(m[0]) - Date.parse(m[1])) / 60000) : undefined }),
      updates, reasons, cancelled: j.estimatedCalls.every((c) => c.cancellation),
    }
  },
  async ping() {
    await gql('{authorities{id}}', 60)
  },
}
