/** Führt nationale Quellen mit dem europäischen Grundgerüst zusammen. */
import type { BoardRow, Call, Check, Moment, Reason, SourceId, Trip } from '../../shared/types.ts'
import { late } from '../delays.ts'
import { lineNumber, matches } from './de.ts'
import { type BoardUpdate, type Live, sameStop, type StopUpdate } from './types.ts'
import { berth } from '../../shared/names.ts'

const near = (a?: string, b?: string, min = 1) => !!a && !!b && Math.abs(Date.parse(a) - Date.parse(b)) <= min * 60_000

/** Bis hierhin gilt "keine Abweichung gemeldet" als Prognose. Davor ist es nur der Fahrplan. */
const SOON = 60 * 60_000
const useful = (base: Moment, u: Live) => !u.soft || (base.basis === 'plan' && Date.parse(base.plan) - Date.now() < SOON)

function better(base: Moment | undefined, u: Live | undefined, src: SourceId): Moment | undefined {
  if (!base || !u || !useful(base, u)) return base
  if (base.basis === 'observed' && !u.seen) return base
  return { plan: base.plan, live: u.at, basis: u.seen ? 'observed' : 'predicted', src }
}

/** Wie viele Planzeiten stimmen überein? Schützt vor Angaben eines ganz anderen Zuges. */
export function overlap(trip: Trip, updates: StopUpdate[]): number {
  const plans = new Set(trip.calls.flatMap((c) => [c.arr?.plan, c.dep?.plan]).filter((t): t is string => !!t).map((t) => Date.parse(t)))
  return updates.filter((u) => (u.planDep && plans.has(Date.parse(u.planDep))) || (u.planArr && plans.has(Date.parse(u.planArr)))).length
}

/** Trägt die Angaben einer Quelle in den Zuglauf ein. Liefert, wie viele Halte zugeordnet wurden. */
export function applyUpdates(trip: Trip, updates: StopUpdate[], src: SourceId): number {
  let hits = 0
  let from = 0
  let shift: { after: number; minutes: number } | undefined
  for (const u of updates) {
    const idx = trip.calls.findIndex((c, i) => {
      if (i < from) return false
      const time = near(c.dep?.plan, u.planDep) || near(c.arr?.plan, u.planArr)
      return time && (!u.name || /^[A-ZÄÖ]{2,4}$/.test(u.name) || sameStop(c.name, u.name) || (near(c.dep?.plan, u.planDep, 0) && near(c.arr?.plan, u.planArr, 0)) || !c.arr || !c.dep)
    })
    if (idx < 0) continue
    from = idx + 1
    hits++
    const c = trip.calls[idx]
    const old = late(c.dep) ?? late(c.arr)
    c.arr = better(c.arr, u.arr, src)
    c.dep = better(c.dep, u.dep, src)
    const fresh = late(c.dep) ?? late(c.arr)
    // Weiß es die Landesquelle deutlich besser, stimmen auch die alten Werte dahinter nicht mehr
    shift = fresh !== undefined && Math.abs(fresh - (old ?? 0)) >= 3 ? { after: idx, minutes: fresh } : undefined
    const [now, plan] = [berth(u.track), berth(u.planTrack)]
    c.sector = now.sector ?? plan.sector ?? c.sector
    if (now.track && now.track !== c.track) {
      c.planTrack = plan.track ?? c.planTrack ?? c.track
      c.track = now.track
      c.trackSrc = src
    } else if (plan.track && !c.planTrack) c.planTrack = plan.track
    if (u.cancelled) c.cancelled = true
    if (u.arrCancelled && c.arr) c.arrCancelled = true
    if (u.depCancelled && c.dep) c.depCancelled = true
    if (u.extra) c.extra = true
    if (u.load) c.load = u.load
  }
  if (shift)
    for (const c of trip.calls.slice(shift.after + 1))
      for (const key of ['arr', 'dep'] as const) {
        const m = c[key]
        if (m && m.basis !== 'observed') c[key] = { plan: m.plan, live: new Date(Date.parse(m.plan) + shift.minutes * 60_000).toISOString(), basis: 'propagated', src }
      }
  settle(trip)
  if (hits && trip.calls.some((c) => (c.arr?.src === src || c.dep?.src === src))) trip.live = true
  return hits
}

/**
 * Stellt die Quellen nebeneinander, am nächsten Halt, zu dem mindestens zwei eine eigene Echtzeit nennen.
 * Jede Quelle wird einzeln auf den unveränderten Zug angewendet, damit keine die andere überdeckt.
 */
export function crossCheck(raw: Trip, base: SourceId, found: { id: SourceId; updates: StopUpdate[] }[], now: number): Omit<Check, 'shown'> | undefined {
  const own = (c: Call | undefined, src?: SourceId) => [c?.dep, c?.arr].find((m) => m?.live && (m.basis === 'observed' || m.basis === 'predicted') && (!src || m.src === src))
  const alone = found.map((f) => {
    const t = structuredClone(raw)
    applyUpdates(t, f.updates, f.id)
    return { id: f.id, calls: t.calls }
  })
  let last: Omit<Check, 'shown'> | undefined
  for (let i = 0; i < raw.calls.length; i++) {
    const c = raw.calls[i]
    const mine = own(c)
    const values = [...(mine ? [{ src: base, delay: late(mine)! }] : []), ...alone.flatMap((a) => { const m = own(a.calls[i], a.id); return m ? [{ src: a.id, delay: late(m)! }] : [] })]
    if (values.length < 2) continue
    const m = c.dep ?? c.arr!
    last = { stop: c.name, plan: m.plan, tz: c.tz, values }
    if (Date.parse(m.plan) + Math.max(...values.map((v) => v.delay)) * 60_000 >= now) return last
  }
  return last
}

/** Fallen Ankunft und Abfahrt aus, entfällt der Halt. Entfallen alle Halte, fällt der Zug aus. */
export function settle(trip: Trip): void {
  for (const c of trip.calls) {
    if (c.cancelled) c.arrCancelled = c.depCancelled = undefined
    else if ((!c.arr || c.arrCancelled) && (!c.dep || c.depCancelled) && (c.arrCancelled || c.depCancelled)) {
      c.cancelled = true
      c.arrCancelled = c.depCancelled = undefined
    }
  }
  if (trip.calls.filter((c) => !c.cancelled).length < 2) trip.cancelled = true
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

/** Trägt die Tafel einer Landesquelle ein. Liefert die Treffer und die Einträge, zu denen es keine Zeile gibt. */
export function mergeBoard(rows: BoardRow[], updates: BoardUpdate[], src: SourceId): { hits: number; rest: BoardUpdate[]; agree: number; differ: number } {
  const free = new Set(updates)
  let hits = 0
  let agree = 0
  let differ = 0
  for (const row of rows) {
    const same = [...free].filter((u) => near(u.plan, row.at.plan, 0))
    const facing = (u: BoardUpdate) => !!u.other && !!row.direction && sameStop(u.other, row.direction)
    const byNumber = same.find((u) => u.number && sameNumber(u, row.line))
    // Zwei S1 zur selben Minute in beide Richtungen: Ohne passende Richtung lieber gar keine Angabe
    const byName = same.filter((x) => matches(x, row.line.number, row.line.name))
    const u = [...free].find((x) => x.key && row.tripId.includes(x.key)) ?? byNumber ?? byName.find(facing) ?? (byName.length === 1 ? byName[0] : undefined)
      ?? same.find((x) => facing(x) && (!x.category || x.category === row.line.category) && !(x.number && row.line.number && x.number !== row.line.number))
    if (!u) continue
    free.delete(u)
    hits++
    if (u.live && !u.soft && row.at.live && row.at.basis !== 'propagated') near(u.live, row.at.live) ? agree++ : differ++
    if (u.live && row.at.basis !== 'observed' && useful(row.at, { at: u.live, seen: false, soft: u.soft })) {
      row.at = { plan: row.at.plan, live: u.live, basis: 'predicted', src }
      row.live = true
      row.src = src
    }
    const [now, plan] = [berth(u.track), berth(u.planTrack)]
    row.sector = now.sector ?? plan.sector ?? row.sector
    if (now.track) {
      if (plan.track || (row.track && row.track !== now.track)) row.planTrack = plan.track ?? row.planTrack ?? row.track
      row.track = now.track
    }
    if (u.cancelled) row.cancelled = true
    if (!row.line.number && u.number) row.line.number = u.number
    if (u.reasons.length) row.reasons = dedupe([...(row.reasons ?? []), ...u.reasons])
  }
  return { hits, rest: [...free], agree, differ }
}
const sameNumber = (u: BoardUpdate, line: BoardRow['line']) => u.number === line.number && !lineNumber(u.number, u.name)

export function dedupe(list: Reason[]): Reason[] {
  const seen = new Set<string>()
  return list.filter((r) => {
    const k = r.text.toLowerCase()
    return !seen.has(k) && !!seen.add(k)
  })
}
