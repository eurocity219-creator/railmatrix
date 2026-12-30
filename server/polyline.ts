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
