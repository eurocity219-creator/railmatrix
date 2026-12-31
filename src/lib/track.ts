import { decodePolyline } from '../../server/polyline.ts'
import type { TripLeg } from '../../shared/types.ts'

/** Der ganze Weg als [lon, lat]. Fehlt der Gleisverlauf, geht es gerade von Halt zu Halt. */
export function pathOf(l: Pick<TripLeg, 'calls' | 'polyline'>): { path: [number, number][]; exact: boolean } {
  if (l.polyline) {
    const i = l.polyline.indexOf(':')
    const pts = decodePolyline(l.polyline.slice(i + 1), Number(l.polyline.slice(0, i))) as [number, number][]
    if (pts.length > l.calls.length * 1.5 + 2) return { path: pts, exact: true }
  }
  return { path: l.calls.map((c) => [c.lon, c.lat]), exact: false }
}
