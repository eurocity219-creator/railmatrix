/**
 * Eine Fahrt auf einen Blick, wie bei einer Fluglinie: wann, wo, wie weit, wie lange noch.
 * Rechnet nur, fragt nichts ab. Läuft gleich in der App, auf dem Server (Benachrichtigungen) und für die spätere iPhone-App.
 */
import { sameStop } from './names.ts'
import { pathOf } from './track.ts'
import type { Call, Moment, TripLeg } from './types.ts'

export type Phase = 'cancelled' | 'later' | 'soon' | 'board' | 'ride' | 'halt' | 'done'
export interface LiveView {
  phase: Phase
  from: Call; to: Call
  /** Minuten bis zur Abfahrt, bis zur Ankunft und seit der Abfahrt */
  toDep: number; toArr: number; gone: number
  km: number; kmDone: number; exact: boolean
  /** 0 bis 1, nach Kilometern */
  progress: number
  /** Verspätung bei Abfahrt und Ankunft, falls eine Quelle sie kennt */
  depLate?: number; arrLate?: number
  next?: Call; last?: Call
  /** Halte bis zum Ausstieg, der eigene mitgezählt */
  stopsLeft: number
  /** Schnitt seit dem letzten Halt in km/h */
  speed?: number
  /** Die Halte zwischen Ein- und Ausstieg mit ihrer Lage auf dem Balken */
  stops: { name: string; at: number }[]
}
const rad = Math.PI / 180
const dist = (a: [number, number], b: [number, number]) => {
  const x = Math.sin(((b[1] - a[1]) * rad) / 2) ** 2 + Math.cos(a[1] * rad) * Math.cos(b[1] * rad) * Math.sin(((b[0] - a[0]) * rad) / 2) ** 2
  return 12742 * Math.asin(Math.min(1, Math.sqrt(x)))
}
const measured = new WeakMap<object, { km: number[]; exact: boolean }>()
/** Kilometer entlang der Gleise bis zu jedem Halt */
export function kmOf(leg: Pick<TripLeg, 'calls' | 'polyline'>): { km: number[]; exact: boolean } {
  const old = measured.get(leg.calls)
  if (old) return old
  const { path, exact } = pathOf(leg)
  const run = [0]
  for (let i = 1; i < path.length; i++) run.push(run[i - 1] + dist(path[i - 1], path[i]))
  let from = 0
  const km = leg.calls.map((c, n) => {
    if (n === leg.calls.length - 1) return run.at(-1) ?? 0
    // Immer vorwärts suchen, sonst springt eine Schleife zurück
    let best = Infinity
    let at = from
    for (let i = from; i < path.length; i++) {
      const d = Math.hypot((path[i][0] - c.lon) * Math.cos(c.lat * rad), path[i][1] - c.lat)
      if (d < best) { best = d; at = i }
    }
    from = at
    return run[at]
  })
  const out = { km, exact }
  measured.set(leg.calls, out)
  return out
}

const at = (m?: Moment) => (m ? Date.parse(m.live ?? m.plan) : undefined)
const lateBy = (m?: Moment) => (m?.live ? Math.round((Date.parse(m.live) - Date.parse(m.plan)) / 60_000) : undefined)
const find = (calls: Call[], name: string | undefined, last = false) => {
  if (!name) return -1
  const hit = (f: (c: Call) => boolean) => (last ? calls.findLastIndex(f) : calls.findIndex(f))
  const exact = hit((c) => c.name === name)
  return exact >= 0 ? exact : hit((c) => sameStop(c.name, name))
}

export function liveView(leg: Pick<TripLeg, 'calls' | 'polyline' | 'cancelled'>, now: number, ab?: string, an?: string): LiveView {
  const { calls } = leg
  // Ohne eigene Wahl gilt der erste und letzte Halt, den der Zug heute wirklich bedient
  const a = Math.max(0, ab && find(calls, ab) >= 0 ? find(calls, ab) : calls.findIndex((c) => !c.cancelled && !c.depCancelled))
  const z0 = find(calls, an, true)
  const z1 = calls.findLastIndex((c) => !c.cancelled && !c.arrCancelled)
  const z = z0 > a ? z0 : z1 > a ? z1 : calls.length - 1
  const [from, to] = [calls[a], calls[z]]
  const { km, exact } = kmOf(leg)
  const total = Math.max(0.1, km[z] - km[a])
  const dep = at(from.dep) ?? at(from.arr) ?? now
  const arr = at(to.arr) ?? at(to.dep) ?? dep
  const gone = leg.cancelled || from.cancelled || from.depCancelled || to.cancelled || to.arrCancelled
  // Wo ist der Zug? Zwischen dem letzten Halt, den er verlassen hat, und dem nächsten
  let here = 0
  let next: Call | undefined
  let last: Call | undefined
  let speed: number | undefined
  let phase: Phase = 'ride'
  if (now >= arr) { here = km[z]; phase = 'done'; last = to }
  else if (now < dep) { here = km[a]; next = from; phase = dep - now > 60 * 60_000 ? 'later' : dep - now > 15 * 60_000 ? 'soon' : 'board' }
  else for (let i = a; i < z; i++) {
    const out = at(calls[i].dep) ?? at(calls[i].arr) ?? dep
    const into = at(calls[i + 1].arr) ?? at(calls[i + 1].dep) ?? out
    const leave = i + 1 === z ? into : at(calls[i + 1].dep) ?? into
    if (now < into) {
      here = km[i] + (km[i + 1] - km[i]) * Math.max(0, Math.min(1, (now - out) / Math.max(1, into - out)))
      last = calls[i]
      next = calls[i + 1]
      if (into - out > 4 * 60_000) speed = Math.round((km[i + 1] - km[i]) / ((into - out) / 3600_000))
      break
    }
    if (now < leave) { here = km[i + 1]; last = calls[i + 1]; next = calls[i + 1]; phase = 'halt'; break }
  }
  const left = calls.slice(a + 1, z + 1).filter((c) => !c.cancelled && (at(c.arr) ?? at(c.dep) ?? 0) > now).length
  return {
    phase: gone ? 'cancelled' : phase, from, to,
    toDep: Math.max(0, Math.ceil((dep - now) / 60_000)), toArr: Math.max(0, Math.ceil((arr - now) / 60_000)), gone: Math.max(0, Math.floor((now - dep) / 60_000)),
    km: total, kmDone: Math.max(0, Math.min(total, here - km[a])), exact, progress: Math.max(0, Math.min(1, (here - km[a]) / total)),
    depLate: lateBy(from.dep), arrLate: lateBy(to.arr), next, last, stopsLeft: left, speed: speed && speed < 400 ? speed : undefined,
    stops: calls.slice(a + 1, z).flatMap((c, i) => (c.cancelled ? [] : [{ name: c.name, at: (km[a + 1 + i] - km[a]) / total }])),
  }
}

/** Das Wichtigste in kleinster Form, für Benachrichtigungen, Widgets und den Sperrbildschirm */
export interface LiveCard {
  v: 1; id: string; train: string; title?: string; phase: Phase
  from: string; to: string; tzFrom?: string; tzTo?: string
  depPlan?: string; dep?: string; arrPlan?: string; arr?: string
  track?: string; trackPlan?: string; trackTo?: string; /** Abschnitt am Bahnsteig */ sector?: string
  progress: number; km: number; kmDone: number; next?: string; nextAt?: string; nextTrack?: string
  /** Haben die Zeiten eine Echtzeitquelle? */
  live: boolean; updatedAt: string
}
export function liveCard(leg: TripLeg, now: number, ab?: string, an?: string): LiveCard {
  const v = liveView(leg, now, ab, an)
  return {
    v: 1, id: leg.tripId, train: leg.line.name, title: leg.line.title, phase: v.phase, from: v.from.name, to: v.to.name, tzFrom: v.from.tz, tzTo: v.to.tz,
    depPlan: v.from.dep?.plan, dep: v.from.dep?.live, arrPlan: v.to.arr?.plan, arr: v.to.arr?.live,
    track: v.from.track ?? v.from.planTrack, trackPlan: v.from.planTrack, sector: v.from.sector, trackTo: v.to.track ?? v.to.planTrack,
    progress: Math.round(v.progress * 1000) / 1000, km: Math.round(v.km), kmDone: Math.round(v.kmDone),
    next: v.next?.name, nextAt: v.next && (v.next.arr?.live ?? v.next.arr?.plan ?? v.next.dep?.live ?? v.next.dep?.plan), nextTrack: v.next?.track ?? v.next?.planTrack,
    live: leg.live, updatedAt: new Date(now).toISOString(),
  }
}
