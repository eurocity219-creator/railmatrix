/** Führt nationale Quellen mit dem europäischen Grundgerüst zusammen. */
import type { BoardRow, Call, Moment, Reason, SourceId, Trip } from '../../shared/types.ts'
import { late } from '../delays.ts'
import { matches } from './de.ts'
import { type BoardUpdate, sameStop, type StopUpdate } from './types.ts'

const near = (a?: string, b?: string, min = 1) => !!a && !!b && Math.abs(Date.parse(a) - Date.parse(b)) <= min * 60_000

function better(base: Moment | undefined, u: { at: string; seen: boolean } | undefined, src: SourceId): Moment | undefined {
  if (!base || !u) return base
  if (base.basis === 'observed' && !u.seen) return base
  return { plan: base.plan, live: u.at, basis: u.seen ? 'observed' : 'predicted', src }
}

/** Trägt die Angaben einer Quelle in den Zuglauf ein. Liefert, wie viele Halte zugeordnet wurden. */
export function applyUpdates(trip: Trip, updates: StopUpdate[], src: SourceId): number {
  let hits = 0
  let from = 0
  for (const u of updates) {
    const idx = trip.calls.findIndex((c, i) => {
      if (i < from) return false
      const time = near(c.dep?.plan, u.planDep) || near(c.arr?.plan, u.planArr)
      return time && (!u.name || /^[A-Z]{2,4}$/.test(u.name) || sameStop(c.name, u.name) || (near(c.dep?.plan, u.planDep, 0) && near(c.arr?.plan, u.planArr, 0)) || !c.arr || !c.dep)
    })
    if (idx < 0) continue
    from = idx + 1
    hits++
    const c = trip.calls[idx]
    c.arr = better(c.arr, u.arr, src)
    c.dep = better(c.dep, u.dep, src)
    if (u.track && u.track !== c.track) {
      c.planTrack = u.planTrack ?? c.planTrack ?? c.track
      c.track = u.track
      c.trackSrc = src
    } else if (u.planTrack && !c.planTrack) c.planTrack = u.planTrack
    if (u.cancelled) c.cancelled = true
    if (u.extra) c.extra = true
    if (u.load) c.load = u.load
  }
  if (hits && updates.some((u) => u.arr || u.dep)) trip.live = true
  return hits
}

/** Kennt nur ein Halt die Verspätung, gilt sie bis auf Weiteres auch für die folgenden. */
export function propagate(calls: Call[], src: SourceId): void {
  let delay: number | undefined
  let from: SourceId = src
  for (const c of calls) {
    for (const key of ['arr', 'dep'] as const) {
      const m = c[key]
      if (!m) continue
      const l = late(m)
      if (l !== undefined) {
        delay = l
        from = m.src ?? src
      } else if (delay !== undefined) c[key] = { plan: m.plan, live: new Date(Date.parse(m.plan) + delay * 60_000).toISOString(), basis: 'propagated', src: from }
    }
  }
}

export function mergeBoard(rows: BoardRow[], updates: BoardUpdate[], src: SourceId): number {
  const free = new Set(updates)
  let hits = 0
  for (const row of rows) {
    const same = [...free].filter((u) => near(u.plan, row.at.plan, 0))
    const u = [...free].find((x) => x.key && row.tripId.includes(x.key)) ?? same.find((x) => matches(x, row.line.number, row.line.name)) ?? same.find((x) => x.other && row.direction && sameStop(x.other, row.direction) && (!x.category || x.category === row.line.category))
    if (!u) continue
    free.delete(u)
    hits++
    if (u.live && row.at.basis !== 'observed') {
      row.at = { plan: row.at.plan, live: u.live, basis: 'predicted', src }
      row.live = true
      row.src = src
    }
    if (u.track) {
      if (u.planTrack || (row.track && row.track !== u.track)) row.planTrack = u.planTrack ?? row.planTrack ?? row.track
      row.track = u.track
    }
    if (u.cancelled) row.cancelled = true
    if (!row.line.number && u.number) row.line.number = u.number
    if (u.reasons.length) row.reasons = dedupe([...(row.reasons ?? []), ...u.reasons])
  }
  return hits
}

export function dedupe(list: Reason[]): Reason[] {
  const seen = new Set<string>()
  return list.filter((r) => {
    const k = r.text.toLowerCase()
    return !seen.has(k) && !!seen.add(k)
  })
}
