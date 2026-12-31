import base from '../public/geo/base.json' with { type: 'json' }

interface Shape { c: string; rings: [number, number][][]; box: [number, number, number, number] }

/** Entpackt die Differenz-Kodierung aus scripts/build-geo.py. */
function decode(a: number[]): [number, number][] {
  const out: [number, number][] = []
  let x = 0
  let y = 0
  for (let i = 0; i < a.length; i += 2) {
    x += a[i]
    y += a[i + 1]
    out.push([x / 1000, y / 1000])
  }
  return out
}

let shapes: Shape[] | undefined
function load(): Shape[] {
  return (shapes ??= (base.countries as { c: string; r: number[][] }[])
    .filter((c) => c.c !== '-99')
    .map(({ c, r }) => {
      const rings = r.map(decode)
      const all = rings.flat()
      const xs = all.map((p) => p[0])
      const ys = all.map((p) => p[1])
      const min = (v: number[]) => v.reduce((a, b) => Math.min(a, b), Infinity)
      const max = (v: number[]) => v.reduce((a, b) => Math.max(a, b), -Infinity)
      return { c, rings, box: [min(xs), min(ys), max(xs), max(ys)] as Shape['box'] }
    }))
}

const memo = new Map<string, string | undefined>()

/** Land zu einer Koordinate, oder undefined auf See und außerhalb Europas. */
export function countryAt(lat: number, lon: number): string | undefined {
  const key = `${lat.toFixed(3)},${lon.toFixed(3)}`
  if (memo.has(key)) return memo.get(key)
  let found: string | undefined
  for (const s of load()) {
    if (lon < s.box[0] || lon > s.box[2] || lat < s.box[1] || lat > s.box[3]) continue
    let inside = false
    for (const ring of s.rings) {
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [xi, yi] = ring[i]
        const [xj, yj] = ring[j]
        if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside
      }
    }
    if (inside) {
      found = s.c
      break
    }
  }
  if (memo.size > 5000) memo.clear()
  memo.set(key, found)
  return found
}

/** Abstand in Kilometern zur nächsten Grenzlinie eines Landes. */
function distance(s: Shape, lat: number, lon: number): number {
  const kx = 111.3 * Math.cos((lat * Math.PI) / 180)
  let best = Infinity
  for (const ring of s.rings)
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const ax = (ring[j][0] - lon) * kx
      const ay = (ring[j][1] - lat) * 111.3
      const bx = (ring[i][0] - lon) * kx
      const by = (ring[i][1] - lat) * 111.3
      const dx = bx - ax
      const dy = by - ay
      const t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1)))
      best = Math.min(best, Math.hypot(ax + t * dx, ay + t * dy))
    }
  return best
}
const close = (s: Shape, lat: number, lon: number, deg: number) => lon > s.box[0] - deg * 2 && lon < s.box[2] + deg * 2 && lat > s.box[1] - deg && lat < s.box[3] + deg

/** Die ersten beiden Stellen einer internationalen Bahnhofsnummer */
const UIC: Record<string, string> = {
  10: 'FI', 51: 'PL', 52: 'BG', 53: 'RO', 54: 'CZ', 55: 'HU', 56: 'SK', 70: 'GB', 71: 'ES', 73: 'GR', 74: 'SE', 76: 'NO', 78: 'HR', 79: 'SI',
  80: 'DE', 81: 'AT', 82: 'LU', 83: 'IT', 84: 'NL', 85: 'CH', 86: 'DK', 87: 'FR', 88: 'BE', 94: 'PT',
}
/** Bahnhöfe so nah an der Grenze, dass die vereinfachte Karte sie ins Nachbarland legt */
const EXACT: [number, number, string][] = [
  [47.0022, 11.5053, 'IT'], [47.4532, 9.6383, 'CH'], [47.6587, 9.1772, 'DE'], [45.8322, 9.0318, 'CH'], [43.3533, -1.7818, 'FR'], [47.613, 12.189, 'DE'],
  [48.769, 14.961, 'CZ'], [48.604, 14.435, 'CZ'], [45.928, 13.61, 'IT'], [49.713, 6.503, 'LU'], [51.463, 4.451, 'BE'],
]
const exact = (lat: number, lon: number) => EXACT.find(([a, b]) => Math.hypot((lat - a) * 111.3, (lon - b) * 111.3 * Math.cos((lat * Math.PI) / 180)) < 0.8)?.[2]
const owners = new Map<string, string | undefined>()
/**
 * Land eines Bahnhofs. An Grenzen zählt die Kennung: Konstanz ist deutsch, liegt auf vereinfachten Karten aber in der Schweiz.
 * Inseln und Häfen, die die vereinfachte Küste abschneidet, gehören zum nächsten Land.
 */
export function countryOf(id: string | undefined, lat: number, lon: number): string | undefined {
  const key = `${id ?? ''}|${lat.toFixed(3)},${lon.toFixed(3)}`
  if (owners.has(key)) return owners.get(key)
  const inside = countryAt(lat, lon)
  const dhid = id?.match(/(?:^|[_-])(?:Parent|P)?(de|at|ch|it|fr|li|hu|cz|sk|si):\d/i)?.[1]?.toUpperCase()
  const code = dhid ?? exact(lat, lon) ?? UIC[id?.match(/(?<!\d)(\d\d)\d{5}(?!\d)/)?.[1] ?? '']
  let out = inside
  if (code && code !== inside) {
    const s = load().find((x) => x.c === code)
    if (s && close(s, lat, lon, 0.4) && distance(s, lat, lon) < (dhid ? 40 : 12)) out = code
  }
  if (!out) {
    let best = 40
    for (const s of load()) {
      if (!close(s, lat, lon, 0.5)) continue
      const d = distance(s, lat, lon)
      if (d < best) {
        best = d
        out = s.c
      }
    }
  }
  if (owners.size > 5000) owners.clear()
  owners.set(key, out)
  return out
}
