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
