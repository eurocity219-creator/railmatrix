/** Kartendaten und Projektion. Alles liegt im eigenen Paket, es wird kein Kartendienst gefragt. */
export type Point = [x: number, y: number]
export interface Base { land: Path2D; borders: Path2D; lakes: Path2D; cities: { name: string; x: number; y: number; rank: number }[] }

/** Web-Mercator, Weltbreite = 4096 Einheiten */
export const WORLD = 4096
export const project = (lon: number, lat: number): Point => {
  const s = Math.sin((lat * Math.PI) / 180)
  return [((lon + 180) / 360) * WORLD, (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * WORLD]
}
export const unproject = (x: number, y: number): [lon: number, lat: number] => {
  const n = Math.PI - (2 * Math.PI * y) / WORLD
  return [(x / WORLD) * 360 - 180, (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)))]
}
function trace(path: Path2D, a: number[], close: boolean, grid = 1000) {
  let x = 0
  let y = 0
  for (let i = 0; i < a.length; i += 2) {
    x += a[i]
    y += a[i + 1]
    const [px, py] = project(x / grid, y / grid)
    if (i) path.lineTo(px, py)
    else path.moveTo(px, py)
  }
  if (close) path.closePath()
}
/** base.json erneuert der Service Worker selbst, die anderen Dateien tragen ihren Fingerabdruck in der Adresse */
export const geoFile = (n: 'base' | 'rail' | 'stations') => `${import.meta.env.BASE_URL}geo/${n}.json${n === 'base' ? '' : `?v=${import.meta.env.VITE_GEO ?? '0'}`}`
let base: Promise<Base> | undefined
export const loadBase = () =>
  (base ??= fetch(geoFile('base')).then((r) => r.json()).then((d: { countries: { r: number[][] }[]; lakes: number[][]; cities: [string, number, number, number][] }) => {
    const land = new Path2D()
    for (const c of d.countries) for (const r of c.r) trace(land, r, true)
    const lakes = new Path2D()
    for (const r of d.lakes) trace(lakes, r, true)
    return { land, borders: land, lakes, cities: d.cities.map(([name, lon, lat, rank]) => ({ name, x: project(lon, lat)[0], y: project(lon, lat)[1], rank })) }
  }).catch((e) => { base = undefined; throw e }))
/** 0 sind die Hauptachsen aus echten Laufwegen, 1 bis 3 das übrige Netz, t die langen Tunnel (auf 10 Meter genau). Siehe scripts/build-axes.py */
export type RailFile = Record<'0' | '1' | '2' | '3', number[][]> & { t: { id: string; name: string; km: number; l: number[] }[] }
let rail: Promise<{ lines: Path2D[]; /** Erst die ab 12 Kilometern, dann die kürzeren */ tunnels: [Path2D, Path2D] }> | undefined
export const loadRail = () =>
  (rail ??= fetch(geoFile('rail')).then((r) => r.json()).then((d: RailFile) => {
    const tunnels: [Path2D, Path2D] = [new Path2D(), new Path2D()]
    for (const k of d.t) trace(tunnels[k.km >= 12 ? 0 : 1], k.l, false, 10_000)
    return {
      tunnels, lines: (['0', '1', '2', '3'] as const).map((k) => {
        const p = new Path2D()
        for (const l of d[k] ?? []) trace(p, l, false)
        return p
      }),
    }
  }).catch((e) => { rail = undefined; throw e }))

/** Punkt auf einem Linienzug bei Anteil f seiner Länge */
export function along(path: Point[], f: number): Point {
  if (path.length === 1 || f <= 0) return path[0]
  if (f >= 1) return path[path.length - 1]
  let total = 0
  for (let i = 1; i < path.length; i++) total += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1])
  let left = total * f
  for (let i = 1; i < path.length; i++) {
    const d = Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1])
    if (left <= d) {
      const k = d ? left / d : 0
      return [path[i - 1][0] + (path[i][0] - path[i - 1][0]) * k, path[i - 1][1] + (path[i][1] - path[i - 1][1]) * k]
    }
    left -= d
  }
  return path[path.length - 1]
}
