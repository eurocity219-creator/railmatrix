import type { Insight, Notice, Reason, SourceReport, Trip, Turnaround } from '../../shared/types.ts'
import { delaySteps, late } from '../delays.ts'
import { UpstreamError } from '../http.ts'
import { type Backend, toTrip } from '../motis.ts'
import { GTFS_CAUSE } from '../reasons.ts'
import { localDate } from '../time.ts'
import { findTurnaround, minTurn } from '../turnaround.ts'
import { austria } from './at.ts'
import { belgium } from './be.ts'
import { switzerland } from './ch.ts'
import { germany, hasKey } from './de.ts'
import { finland } from './fi.ts'
import { britain } from './gb.ts'
import { ireland } from './ie.ts'
import { applyUpdates, crossCheck, dedupe, propagate, settle } from './merge.ts'
import { norway } from './no.ts'
import { sweden } from './se.ts'
import { report, sameStop, type Source } from './types.ts'

export const SOURCES: Source[] = [germany, switzerland, austria, belgium, finland, norway, ireland, britain, sweden]
const DAY_TZ: Record<string, string> = { FI: 'Europe/Helsinki', BE: 'Europe/Brussels' }

export async function insight(backend: Backend, id: string, lang?: string): Promise<Insight> {
  const now = Date.now()
  const trip = toTrip(await backend.trip(id, lang))
  if (backend.demo) trip.demo = true
  const visited = new Set(trip.calls.map((c) => c.country))
  const base: SourceReport = report(backend.demo ? 'demo' : 'transitous', trip.live || trip.cancelled ? 'ok' : 'nomatch', { delay: firstDelay(trip, now), cancelled: trip.cancelled || undefined })

  const picked = backend.demo ? [] : SOURCES.filter((s) => s.trip && s.countries.some((c) => visited.has(c)))
  const [found, before_, after_] = await Promise.all([
    Promise.all(picked.map(async (s) => {
      if (!s.enabled()) return { s, f: { report: report(s.id, 'off') } }
      try {
        return { s, f: await s.trip!(trip, now) }
      } catch (e) {
        const id_ = s.id === 'dbf' && hasKey() ? 'db' : s.id
        return { s, f: { report: report(id_, 'error', { detail: e instanceof UpstreamError ? e.message : undefined }) } }
      }
    })),
    findTurnaround(backend, trip, 'before', lang).catch(() => undefined),
    findTurnaround(backend, trip, 'after', lang).catch(() => undefined),
  ])

  const compared = crossCheck(trip, base.id, found.flatMap(({ f }) => (f?.updates ? [{ id: f.report.id, updates: f.updates }] : [])), now)
  const sources = [base]
  const reasons: Reason[] = []
  let formation: Insight['formation']
  let vehicles: string[] | undefined
  for (const { f } of found) {
    if (!f) continue
    sources.push(f.report)
    if (f.updates) applyUpdates(trip, f.updates, f.report.id)
    if (f.dropped) for (const c of trip.calls) if (f.dropped.some((n) => sameStop(n, c.name))) c.cancelled = true
    settle(trip)
    if (f.cancelled) trip.cancelled = true
    if (f.reasons) reasons.push(...f.reasons)
    if (f.notices) trip.notices.push(...f.notices)
    formation ??= f.formation
    vehicles ??= f.vehicles?.length ? f.vehicles : undefined
  }
  if (trip.live) propagate(trip.calls, base.id)
  for (const n of trip.notices) {
    const t = n.cause && GTFS_CAUSE[n.cause]
    if (t && n.cause !== 'OTHER_CAUSE' && isDelayNotice(n)) {
      const short = n.title.length <= 60 && n.effect === 'SIGNIFICANT_DELAYS'
      reasons.push({ text: short ? n.title : t[0], textEn: short && lang === 'en' ? n.title : t[1], src: base.id, kind: 'delay', detail: n.text ?? (short ? undefined : n.title), notice: n.title })
    }
  }

  const at = compared && trip.calls.find((c) => c.name === compared.stop && (c.dep ?? c.arr)?.plan === compared.plan)
  const check = compared && { ...compared, shown: (at?.dep ?? at?.arr)?.src ?? base.id }
  const [before, after] = await Promise.all([confirm(trip, before_, vehicles, 'before'), confirm(trip, after_, vehicles, 'after')])

  let knockOn: Insight['knockOn']
  const start = trip.calls[0].dep
  // Nur warnen, wenn der Zubringer wirklich zu spät ist und die Wende halbwegs sicher
  if (before && start && !before.cancelled && before.certainty !== 'possible' && (late(before.at) ?? 0) >= 1) {
    const ready = Date.parse(before.at.live ?? before.at.plan) + Math.min(minTurn(trip.line.mode), before.planMinutes) * 60_000
    const extra = Math.ceil((ready - Date.parse(start.plan)) / 60_000)
    const known = late(start) ?? 0
    if (extra > known + 1 && Date.parse(start.live ?? start.plan) > now) knockOn = { minutes: extra, at: new Date(ready).toISOString() }
  }
  return { trip, reasons: dedupe(reasons), steps: delaySteps(trip.calls, now), before, after, knockOn, formation, vehicles, sources, check }
}

const isDelayNotice = (n: Notice) => n.effect === 'SIGNIFICANT_DELAYS' || n.effect === 'DETOUR' || n.effect === 'REDUCED_SERVICE' || n.effect === 'NO_SERVICE' || n.effect === undefined
function firstDelay(trip: Trip, now: number): number | undefined {
  let last: number | undefined
  for (const c of trip.calls) {
    if (c.cancelled) continue
    const m = [c.dep, c.arr].find((x) => late(x) !== undefined)
    const l = late(m)
    if (l === undefined) continue
    last = l
    if (Date.parse(m!.live!) >= now) return l
  }
  return last
}

/** Gleiche Fahrzeugnummern in beiden Zügen beweisen die Wende, verschiedene widerlegen sie. */
async function confirm(trip: Trip, turn: Turnaround | undefined, vehicles: string[] | undefined, side: 'before' | 'after'): Promise<Turnaround | undefined> {
  if (!turn?.line.number || !vehicles?.length) return turn
  const call = side === 'before' ? trip.calls[0] : trip.calls.at(-1)!
  const src = SOURCES.find((s) => s.vehicles && call.country && s.countries.includes(call.country))
  if (!src?.vehicles) return turn
  try {
    const day = localDate(Date.parse(turn.at.plan), DAY_TZ[call.country!] ?? 'UTC')
    const other = await src.vehicles(turn.line, day)
    const shared = other.filter((v) => vehicles.includes(v))
    if (shared.length) {
      turn.certainty = 'confirmed'
      turn.evidence.push('vehicle')
      turn.vehicles = shared
    } else if (other.length) return undefined
  } catch { /* bleibt eine Vermutung */ }
  return turn
}
