import type { Insight, Notice, Reason, SourceReport, Trip, Turnaround } from '../../shared/types.ts'
import { delaySteps, late } from '../delays.ts'
import { type Backend, toTrip } from '../motis.ts'
import { GTFS_CAUSE } from '../reasons.ts'
import { localDate } from '../time.ts'
import { findTurnaround, minTurn } from '../turnaround.ts'
import { austria } from './at.ts'
import { belgium } from './be.ts'
import { switzerland } from './ch.ts'
import { germany, hasKey } from './de.ts'
import { finland } from './fi.ts'
import { applyUpdates, dedupe, propagate } from './merge.ts'
import { norway } from './no.ts'
import { report, type Source } from './types.ts'

export const SOURCES: Source[] = [germany, switzerland, austria, belgium, finland, norway]
const DAY_TZ: Record<string, string> = { FI: 'Europe/Helsinki', BE: 'Europe/Brussels' }

export async function insight(backend: Backend, id: string, lang?: string): Promise<Insight> {
  const now = Date.now()
  const trip = toTrip(await backend.trip(id, lang))
  if (backend.demo) trip.demo = true
  const visited = new Set(trip.calls.map((c) => c.country))
  const base: SourceReport = report(backend.demo ? 'demo' : 'transitous', trip.live ? 'ok' : 'nomatch', { delay: firstDelay(trip, now) })

  const picked = backend.demo ? [] : SOURCES.filter((s) => s.trip && s.countries.some((c) => visited.has(c)))
  const [found, before, after] = await Promise.all([
    Promise.all(picked.map(async (s) => {
      if (!s.enabled()) return { s, f: { report: report(s.id, 'off') } }
      try {
        return { s, f: await s.trip!(trip, now) }
      } catch (e) {
        const id_ = s.id === 'dbf' && hasKey() ? 'db' : s.id
        return { s, f: { report: report(id_, 'error', { detail: e instanceof Error ? e.message : undefined }) } }
      }
    })),
    findTurnaround(backend, trip, 'before', lang).catch(() => undefined),
    findTurnaround(backend, trip, 'after', lang).catch(() => undefined),
  ])

  const sources = [base]
  const reasons: Reason[] = []
  let formation: Insight['formation']
  let vehicles: string[] | undefined
  for (const { f } of found) {
    if (!f) continue
    sources.push(f.report)
    if (f.updates) applyUpdates(trip, f.updates, f.report.id)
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
      reasons.push({ text: short ? n.title : t[0], textEn: short && lang === 'en' ? n.title : t[1], src: base.id, kind: 'delay' })
    }
  }

  await Promise.all([confirm(trip, before, vehicles, 'before'), confirm(trip, after, vehicles, 'after')])

  let knockOn: Insight['knockOn']
  const start = trip.calls[0].dep
  if (before && start && !before.cancelled) {
    const ready = Date.parse(before.at.live ?? before.at.plan) + minTurn(trip.line.mode) * 60_000
    const extra = Math.ceil((ready - Date.parse(start.plan)) / 60_000)
    const known = late(start) ?? 0
    if (extra > known + 1 && Date.parse(start.live ?? start.plan) > now) knockOn = { minutes: extra, at: new Date(ready).toISOString() }
  }
  return { trip, reasons: dedupe(reasons), steps: delaySteps(trip.calls), before, after, knockOn, formation, vehicles, sources }
}

const isDelayNotice = (n: Notice) => n.effect === 'SIGNIFICANT_DELAYS' || n.effect === 'DETOUR' || n.effect === 'REDUCED_SERVICE' || n.effect === 'NO_SERVICE' || n.effect === undefined
function firstDelay(trip: Trip, now: number): number | undefined {
  let last: number | undefined
  for (const c of trip.calls) {
    const l = late(c.dep) ?? late(c.arr)
    if (l === undefined) continue
    last = l
    if (Date.parse((c.dep ?? c.arr)!.live!) >= now) return l
  }
  return last
}

/** Gleiche Fahrzeugnummern in beiden Zügen beweisen die Wende, verschiedene widerlegen sie. */
async function confirm(trip: Trip, turn: Turnaround | undefined, vehicles: string[] | undefined, side: 'before' | 'after') {
  if (!turn?.line.number || !vehicles?.length) return
  const call = side === 'before' ? trip.calls[0] : trip.calls.at(-1)!
  const src = SOURCES.find((s) => s.vehicles && call.country && s.countries.includes(call.country))
  if (!src?.vehicles) return
  try {
    const day = localDate(Date.parse(turn.at.plan), DAY_TZ[call.country!] ?? 'UTC')
    const other = await src.vehicles(turn.line.number, day, turn.line.category)
    const shared = other.filter((v) => vehicles.includes(v))
    if (shared.length) {
      turn.certainty = 'confirmed'
      turn.evidence.push('vehicle')
      turn.vehicles = shared
    } else if (other.length) turn.certainty = 'possible'
  } catch { /* bleibt eine Vermutung */ }
}
