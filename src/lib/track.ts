import { decodePolyline } from '../../server/polyline.ts'
import type { Call, TripLeg } from '../../shared/types.ts'

/** Der ganze Weg als [lon, lat]. Fehlt der Gleisverlauf, geht es gerade von Halt zu Halt. */
export function pathOf(l: Pick<TripLeg, 'calls' | 'polyline'>): { path: [number, number][]; exact: boolean } {
  if (l.polyline) {
    const i = l.polyline.indexOf(':')
    const pts = decodePolyline(l.polyline.slice(i + 1), Number(l.polyline.slice(0, i))) as [number, number][]
    if (pts.length > l.calls.length * 1.5 + 2) return cover(pts, l.calls)
  }
  return { path: l.calls.map((c) => [c.lon, c.lat]), exact: false }
}

/** Manche Datensätze zeichnen nur bis zur Grenze. Die Halte dahinter kommen gerade dazu, damit keine Kilometer fehlen. */
function cover(path: [number, number][], calls: Pick<Call, 'lat' | 'lon'>[]): { path: [number, number][]; exact: boolean } {
  const far = (c: Pick<Call, 'lat' | 'lon'>) => {
    const kx = Math.cos((c.lat * Math.PI) / 180)
    let d = Infinity
    for (let i = 1; i < path.length; i++) {
      const [ax, ay, bx, by] = [(path[i - 1][0] - c.lon) * kx, path[i - 1][1] - c.lat, (path[i][0] - c.lon) * kx, path[i][1] - c.lat]
      const len = (bx - ax) ** 2 + (by - ay) ** 2
      const t = len ? Math.max(0, Math.min(1, -(ax * (bx - ax) + ay * (by - ay)) / len)) : 0
      d = Math.min(d, Math.hypot(ax + t * (bx - ax), ay + t * (by - ay)))
    }
    return d * 111.2 > 3
  }
  const first = calls.findIndex((c) => !far(c))
  const last = calls.findLastIndex((c) => !far(c))
  const at = (c: Pick<Call, 'lat' | 'lon'>): [number, number] => [c.lon, c.lat]
  if (first < 0) return { path: calls.map(at), exact: false }
  const [head, tail] = [calls.slice(0, first).map(at), calls.slice(last + 1).map(at)]
  return { path: [...head, ...path, ...tail], exact: !head.length && !tail.length }
}
