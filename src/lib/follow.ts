/** Welche Fahrt ist gerade dran? Aus gemerkten Reisen und Zügen. */
import type { Journey, TripLeg } from '../../shared/types.ts'
import { best } from './format.ts'
import type { SavedJourney, SavedTrain } from './store.ts'

export const tripsOf = (j: Journey) => j.legs.filter((l): l is TripLeg => l.type === 'trip')
const endOf = (l: TripLeg) => { const c = l.calls.at(-1)!; return Date.parse(best((c.arr ?? c.dep)!)) }
/** Der Zug, in dem man sitzt oder auf den man wartet */
export function stage(j: Journey, now: number): number {
  const list = tripsOf(j)
  const i = list.findIndex((l) => endOf(l) > now)
  return i < 0 ? list.length - 1 : i
}
export type Follow = { kind: 'reise'; s: SavedJourney; from: number } | { kind: 'zug'; s: SavedTrain; from: number }
/** Die nächste gemerkte Fahrt: läuft gerade oder beginnt bald */
export function upNext(journeys: SavedJourney[], trains: SavedTrain[], now: number, demo: boolean, ahead = 18 * 3600_000): Follow | undefined {
  const all: Follow[] = [
    ...journeys.filter((s) => !!s.demo === demo && tripsOf(s.journey).length && Date.parse(best(s.journey.arr)) > now - 20 * 60_000).map((s): Follow => ({ kind: 'reise', s, from: Date.parse(best(s.journey.dep)) })),
    // Ohne bekanntes Ende gilt ein Zug zwölf Stunden lang als unterwegs
    ...trains.filter((s) => !!s.demo === demo && s.dep && Date.parse(s.arr ?? new Date(Date.parse(s.dep) + 12 * 3600_000).toISOString()) > now - 20 * 60_000).map((s): Follow => ({ kind: 'zug', s, from: Date.parse(s.dep) })),
  ]
  return all.filter((f) => f.from - now < ahead).sort((a, b) => a.from - b.from)[0]
}
