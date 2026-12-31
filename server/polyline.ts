/** Googles Kurzschreibweise für Linienzüge, ergibt [Länge, Breite] */
export function decodePolyline(encoded: string, precision: number): [number, number][] {
  const f = 10 ** precision
  const out: [number, number][] = []
  let i = 0
  let lat = 0
  let lon = 0
  const next = () => {
    let shiftBy = 0
    let result = 0
    let b: number
    do {
      b = encoded.charCodeAt(i++) - 63
      result += (b & 31) * 2 ** shiftBy
      shiftBy += 5
    } while (b >= 32 && i < encoded.length)
    return result % 2 ? -(result + 1) / 2 : result / 2
  }
  while (i < encoded.length) {
    lat += next()
    lon += next()
    out.push([lon / f, lat / f])
  }
  return out
}
export function encodePolyline(path: [number, number][], precision: number): string {
  const f = 10 ** precision
  let out = ''
  let lat = 0
  let lon = 0
  const put = (v: number) => {
    let n = v < 0 ? -v * 2 - 1 : v * 2
    while (n >= 32) {
      out += String.fromCharCode((n % 32) + 32 + 63)
      n = Math.floor(n / 32)
    }
    out += String.fromCharCode(n + 63)
  }
  for (const [x, y] of path) {
    const [a, b] = [Math.round(y * f), Math.round(x * f)]
    put(a - lat)
    put(b - lon)
    lat = a
    lon = b
  }
  return out
}
/** Linienzug auf das Nötige eindampfen (Douglas-Peucker). */
export function simplify(p: [number, number][], tolerance: number): [number, number][] {
  if (p.length < 3) return p
  const keep = new Uint8Array(p.length)
  keep[0] = keep[p.length - 1] = 1
  const stack: [number, number][] = [[0, p.length - 1]]
  while (stack.length) {
    const [a, b] = stack.pop()!
    const [ax, ay] = p[a]
    const dx = p[b][0] - ax
    const dy = p[b][1] - ay
    const len = Math.hypot(dx, dy) || 1e-9
    let far = 0
    let at = -1
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs(dy * (p[i][0] - ax) - dx * (p[i][1] - ay)) / len
      if (d > far) {
        far = d
        at = i
      }
    }
    if (far > tolerance && at > 0) {
      keep[at] = 1
      stack.push([a, at], [at, b])
    }
  }
  return p.filter((_, i) => keep[i])
}
