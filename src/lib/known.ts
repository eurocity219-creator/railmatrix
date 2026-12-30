/** Eine angetippte Verbindung ist sofort da, während die frischen Zeiten laden. */
import type { Journey } from '../../shared/types.ts'
const known = new Map<string, Journey>()
export const keepJourney = (j: Journey) => {
  if (known.size > 80) known.clear()
  known.set(j.id, j)
}
export const knownJourney = (id: string) => known.get(id)
