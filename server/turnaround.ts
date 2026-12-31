/**
 * Aus welchem Zug wendet dieser Zug? Dafür gibt es europaweit keine offene Datenquelle.
 * Wir leiten es ab: Welcher Zug endet vorher am selben Bahnhof, möglichst am selben Gleis,
 * auf derselben Linie und beim selben Betreiber? Wo Fahrzeugnummern offen sind, wird damit bestätigt.
 */
import type { Trip, Turnaround } from '../shared/types.ts'
import { late } from './delays.ts'
import { plain } from './enrich/types.ts'
import { type Backend, type MStopTime, RAIL, tidy, toCall, toLine, toMode } from './motis.ts'
import { lineName } from './lines.ts'
import { mins } from './time.ts'

const FAMILY: Record<string, number> = { highspeed: 2, longdistance: 2, night: 2, regionalfast: 1, regional: 1, suburban: 0 }

export async function findTurnaround(backend: Backend, trip: Trip, side: 'before' | 'after', lang?: string): Promise<Turnaround | undefined> {
  const call = side === 'before' ? trip.calls[0] : trip.calls.at(-1)!
  const own = side === 'before' ? call.dep : call.arr
  if (!own || !(trip.line.mode in FAMILY)) return undefined
  const ask = (time: string, direction: 'EARLIER' | 'LATER', n: number) => backend.board({
    stop: call.id, center: `${call.lat},${call.lon}`, time, arrive: side === 'before', modes: RAIL, n, direction, lang,
  })
  const start = Date.parse(own.plan)
  const soon = side === 'before' && start - Date.now() < 3 * 3600_000 && Date.now() - start < 3 * 3600_000
  const [main, late_] = await Promise.all([
    ask(own.plan, side === 'before' ? 'EARLIER' : 'LATER', 45),
    // Tafeln sind nach Ist-Zeit sortiert. Ein stark verspäteter Zubringer steht erst hinter der eigenen Abfahrt.
    soon ? ask(own.plan, 'LATER', 40).catch(() => undefined) : undefined,
  ])
  const seen = new Set<string>()
  return pickTurnaround(trip, [...main.stopTimes, ...(late_?.stopTimes ?? [])].filter((e) => !seen.has(e.tripId) && seen.add(e.tripId)), side)
}

export function pickTurnaround(trip: Trip, entries: MStopTime[], side: 'before' | 'after'): Turnaround | undefined {
  const before = side === 'before'
  const call = before ? trip.calls[0] : trip.calls.at(-1)!
  const own = (before ? call.dep : call.arr)!
  const ownTrack = track(call.track ?? call.planTrack)
  const here = plain(call.name)
  const far = plain((before ? trip.destination : trip.origin)?.name ?? '')
  const limit = trip.line.mode === 'suburban' ? 45 : trip.line.mode === 'night' ? 0 : 150
  if (!limit) return undefined

  type Candidate = { score: number; turn: Turnaround; gap: number; end: boolean; track?: string }
  const list: Candidate[] = []
  for (const e of entries) {
    if (e.tripId === trip.tripId) continue
    const c = toCall(e.place, !!e.realTime)
    const at = before ? c.arr : c.dep
    if (!at) continue
    const gap = before ? mins(own.plan, at.plan) : mins(at.plan, own.plan)
    if (gap < 2 || gap > limit) continue
    // Ist der eigene Zug schon weg, bevor der andere ankam, kann er es nicht gewesen sein
    const [first, second] = before ? [at, own] : [own, at]
    if (first.live && second.live && second.basis === 'observed' && Date.parse(first.live) > Date.parse(second.live)) continue
    const edge = before ? e.tripTo : e.tripFrom
    const end = !!edge && (edge.stopId === e.place.stopId || plain(edge.name) === here)
    const line = lineName(toLine(e), e.tripFrom && tidy(e.tripFrom.name), e.tripTo && tidy(e.tripTo.name), e.tripId)
    const t = track(c.track ?? c.planTrack)
    const evidence: Turnaround['evidence'] = []
    let score = 0
    if (t && ownTrack) {
      if (t === ownTrack) {
        score += 4
        evidence.push('track')
      } else score -= 3
    }
    const mode = toMode(e.mode)
    if (FAMILY[mode] !== FAMILY[trip.line.mode]) score -= 5
    if (line.name === trip.line.name || (line.category === trip.line.category && !!line.category && FAMILY[mode] === 2)) {
      score += 2
      evidence.push('line')
    }
    if (line.operator && trip.line.operator) {
      if (line.operator === trip.line.operator) {
        score += 1.5
        evidence.push('operator')
      } else score -= 4
    }
    const other = plain((before ? e.tripFrom : e.tripTo)?.name ?? '')
    if (far && other && far === other) {
      score += 2
      evidence.push('route')
    }
    if (gap >= 4 && gap <= 70) score += 0.5
    score -= gap / 200
    list.push({
      score, gap, end, track: t,
      turn: {
        tripId: e.tripId, line, place: tidy((before ? e.tripFrom : e.tripTo)?.name ?? e.headsign ?? ''), at, tz: c.tz, track: c.track ?? c.planTrack,
        cancelled: !!(e.cancelled || e.tripCancelled || e.place.cancelled), planMinutes: gap, certainty: 'possible', evidence,
      },
    })
  }
  const fits = list.filter((c) => c.end && c.score >= 3.5).sort((a, b) => b.score - a.score || a.gap - b.gap)
  // Ohne gleiches Gleis oder Gegenrichtung zählt ein Treffer nur, wenn sonst keiner in Frage kommt
  if (fits.length === 1 && fits[0].score < 4.5 && fits[0].gap <= 60) fits[0].turn.evidence.push('only')
  const sorted = fits.filter((c) => c.score >= 4.5 || c.turn.evidence.includes('only'))
  const best = sorted.find((c) => {
    if (!c.track || c.track !== ownTrack) return true
    // Stand dazwischen ein anderer Zug am selben Gleis, kann es nicht dieser gewesen sein
    return !list.some((o) => o !== c && o.track === c.track && o.gap < c.gap && !o.turn.cancelled)
  })
  if (!best) return undefined
  const { turn } = best
  const rival = sorted.find((c) => c !== best && !(c.track && c.track === best.track && c.gap > best.gap) && Math.abs(c.score - best.score) < 1)
  turn.certainty = turn.evidence.includes('track') && turn.evidence.length >= 3 && !rival ? 'likely' : 'possible'
  const ownLate = late(own) ?? 0
  const feed = late(turn.at)
  if (feed !== undefined) turn.liveMinutes = before ? turn.planMinutes + ownLate - feed : turn.planMinutes + feed - ownLate
  return turn
}
const track = (t?: string) => t?.trim().toUpperCase().replace(/^(GLEIS|GL\.?|BSTG\.?)\s*/, '').replace(/(?<=\d)\s?[A-Z](-[A-Z])?$/, '') || undefined

/** Mindestzeit, die ein Zug zum Wenden braucht: Führerstand wechseln, Bremsprobe, Aufrüsten. */
export const minTurn = (mode: string) => (mode === 'suburban' ? 4 : FAMILY[mode] === 2 ? 10 : 6)
