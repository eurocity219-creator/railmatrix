/** Finnland über Digitraffic (Fintraffic, CC BY 4.0): Ist-Zeiten, Ursachen und Fahrzeugnummern. */
import type { Coach, Formation, Reason } from '../../shared/types.ts'
import { load } from '../http.ts'
import { FI_CAUSE } from '../reasons.ts'
import { iso, localDate } from '../time.ts'
import { type BoardUpdate, report, type Source, type StopUpdate } from './types.ts'

const BASE = 'https://rata.digitraffic.fi/api/v1'
const TZ = 'Europe/Helsinki'
const headers = { 'Digitraffic-User': 'RailMatrix' }

interface FiRow {
  stationShortCode: string; type: 'ARRIVAL' | 'DEPARTURE'; trainStopping: boolean; commercialTrack?: string; cancelled: boolean
  scheduledTime: string; liveEstimateTime?: string; actualTime?: string; differenceInMinutes?: number
  causes?: { categoryCode: string; detailedCategoryCode?: string; thirdCategoryCode?: string }[]
}
export interface FiTrain { trainNumber: number; trainType: string; commuterLineID?: string; cancelled: boolean; timeTableRows: FiRow[] }
interface FiCode { categoryCode?: string; detailedCategoryCode?: string; passengerTerm?: { en?: string }; detailedCategoryName?: string }

export function fiUpdates(t: FiTrain): { updates: StopUpdate[]; causes: { code: string; detail?: string; at: string }[] } {
  const updates: StopUpdate[] = []
  const causes: { code: string; detail?: string; at: string }[] = []
  for (const r of t.timeTableRows) {
    for (const c of r.causes ?? []) causes.push({ code: c.categoryCode, detail: c.detailedCategoryCode, at: r.stationShortCode })
    if (!r.trainStopping) continue
    const plan = iso(Date.parse(r.scheduledTime))
    const live = r.actualTime ?? r.liveEstimateTime
    const m = live ? { at: iso(Date.parse(live)), seen: !!r.actualTime } : undefined
    if (r.type === 'ARRIVAL') updates.push({ name: r.stationShortCode, planArr: plan, arr: m, track: r.commercialTrack || undefined, arrCancelled: r.cancelled || undefined })
    else {
      const prev = updates.at(-1)
      if (prev?.name === r.stationShortCode && !prev.planDep) Object.assign(prev, { planDep: plan, dep: m, track: r.commercialTrack || prev.track, depCancelled: r.cancelled || undefined })
      else updates.push({ name: r.stationShortCode, planDep: plan, dep: m, track: r.commercialTrack || undefined, depCancelled: r.cancelled || undefined })
    }
  }
  return { updates, causes }
}

async function detailText(code?: string): Promise<string | undefined> {
  if (!code) return undefined
  const list = await load<FiCode[]>(`${BASE}/metadata/detailed-cause-category-codes`, { ttl: 86_400, headers, timeout: 5000 })
  const hit = list.find((c) => c.detailedCategoryCode === code)
  return hit?.passengerTerm?.en
}

interface FiUnit { vehicleNumber?: string; locomotiveType?: string; wagonType?: string; location: number; salesNumber?: number; length?: number; catering?: boolean; playground?: boolean; pet?: boolean; disabled?: boolean; luggage?: boolean }
interface FiSection { beginTimeTableRow?: { stationShortCode: string }; locomotives: FiUnit[]; wagons: FiUnit[] }
const composition = (day: string, number?: string) => load<{ journeySections?: FiSection[] }>(`${BASE}/compositions/${day}/${number}`, { ttl: 600, headers, timeout: 5000 })
export function fiFormation(sections: FiSection[] | undefined, station: string): Formation | undefined {
  const s = sections?.[0]
  if (!s) return undefined
  const cars = s.wagons.map((w): Coach & { at: number } => ({
    at: w.location, number: w.salesNumber ? String(w.salesNumber) : undefined, model: w.wagonType, id: w.vehicleNumber, type: w.catering ? 'restaurant' : 'standard', classes: [], length: w.length ? Math.round(w.length / 100) : undefined,
    offers: [w.playground && 'family', w.pet && 'pet', w.disabled && 'wheelchair', w.luggage && 'luggage', w.catering && 'restaurant'].filter((x): x is string => !!x),
  }))
  const locos = s.locomotives.filter(() => !s.wagons.length || s.locomotives.some((l) => !s.wagons.some((w) => w.location === l.location))).map((l) => ({ at: l.location, type: 'locomotive', model: l.locomotiveType, id: l.vehicleNumber, classes: [], offers: [] }))
  const coaches = [...locos, ...cars].sort((a, b) => a.at - b.at).map(({ at: _, ...c }): Coach => c)
  return coaches.length ? { station, coaches, src: 'fi' } : undefined
}

export const finland: Source = {
  id: 'fi',
  countries: ['FI'],
  enabled: () => true,
  async trip(trip) {
    const number = trip.line.number
    if (!number) return undefined
    const day = localDate(Date.parse((trip.calls[0].dep ?? trip.calls[0].arr)!.plan), TZ)
    const [train] = await load<FiTrain[]>(`${BASE}/trains/${day}/${number}`, { ttl: 15, headers, timeout: 7000 })
    if (!train) return { report: report('fi', 'nomatch') }
    const { updates, causes } = fiUpdates(train)
    const reasons: Reason[] = []
    for (const c of causes.reverse()) {
      const t = FI_CAUSE[c.code]
      if (!t || reasons.some((r) => r.text === t[0])) continue
      reasons.push({ text: t[0], textEn: (await detailText(c.detail).catch(() => undefined)) ?? t[1], src: 'fi', kind: 'delay' })
    }
    const next = updates.find((u) => (u.dep && !u.dep.seen) || (u.arr && !u.arr.seen)) ?? updates.at(-1)
    const m = next?.arr && !next.arr.seen ? [next.arr.at, next.planArr] : next?.dep ? [next.dep.at, next.planDep] : [next?.arr?.at, next?.planArr]
    return {
      report: report('fi', 'ok', { delay: m[0] && m[1] ? Math.round((Date.parse(m[0]) - Date.parse(m[1])) / 60000) : undefined, cancelled: train.cancelled || undefined }),
      updates, reasons: reasons.slice(0, 3), cancelled: train.cancelled,
      vehicles: await this.vehicles!(trip.line, day).catch(() => undefined),
      formation: await composition(day, number).then((c) => fiFormation(c.journeySections, trip.calls[0].name), () => undefined),
    }
  },
  async board(station, rows, arrivals, now) {
    const code = station.id.match(/fi-digitraffic_([A-ZÄÖÅ]{2,5})$/i)?.[1]
    const first = rows[0] ? Date.parse(rows[0].at.plan) : now
    if (!code || first - now > 6 * 3600_000 || now - first > 3600_000) return undefined
    const span = arrivals ? 'arrival' : 'departure'
    const other = arrivals ? 'departure' : 'arrival'
    const trains = await load<FiTrain[]>(
      `${BASE}/live-trains/station/${code}?minutes_before_${span}=300&minutes_after_${span}=30&minutes_before_${other}=0&minutes_after_${other}=0`, { ttl: 20, headers, timeout: 7000 })
    const updates = trains.flatMap((t): BoardUpdate[] => {
      const row = t.timeTableRows.find((r) => r.stationShortCode === code && r.type === (arrivals ? 'ARRIVAL' : 'DEPARTURE'))
      if (!row) return []
      const live = row.actualTime ?? row.liveEstimateTime
      const reasons = [...new Set((row.causes ?? []).map((c) => c.categoryCode))].flatMap((c): Reason[] => (FI_CAUSE[c] ? [{ text: FI_CAUSE[c][0], textEn: FI_CAUSE[c][1], src: 'fi', kind: 'delay' }] : []))
      return [{ number: String(t.trainNumber), name: t.commuterLineID || `${t.trainType} ${t.trainNumber}`, plan: iso(Date.parse(row.scheduledTime)), live: live && iso(Date.parse(live)), track: row.commercialTrack || undefined, cancelled: row.cancelled || t.cancelled, reasons }]
    })
    return { report: report('fi', 'ok', { at: station.name }), updates }
  },
  async vehicles(line, day) {
    const c = await composition(day, line.number)
    const all = (c.journeySections ?? []).flatMap((s) => [...s.locomotives, ...s.wagons]).map((u) => u.vehicleNumber).filter((v): v is string => !!v)
    return [...new Set(all)]
  },
  async ping() {
    await load(`${BASE}/live-trains/station/HKI?departing_trains=1&arriving_trains=0&departed_trains=0&arrived_trains=0`, { ttl: 60, headers, timeout: 5000 })
  },
}
