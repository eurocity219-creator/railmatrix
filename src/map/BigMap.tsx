/** Die große Karte. Wird erst geladen, wenn man sie öffnet. */
import 'maplibre-gl/dist/maplibre-gl.css'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import type {} from 'geojson'
import { type ExpressionSpecification, type GeoJSONSource, type LngLatBoundsLike, Map as Libre, setWorkerUrl } from 'maplibre-gl'
import { useEffect, useImperativeHandle, useRef, type Ref } from 'react'
import { type Landmark, LANDMARKS } from '../../shared/landmarks.ts'
import type { MapTrain } from '../../shared/types.ts'
import { along, geoFile, type Point, type RailFile } from '../lib/geo.ts'
import { COLORS, type Ground, mapStyle } from './style.ts'

setWorkerUrl(workerUrl)

export interface Lay { trains: boolean; stations: boolean; marks: boolean; relief: boolean }
export interface MapRoute { lines: { path: [number, number][]; walk?: boolean }[]; stops: { at: [number, number]; name: string; major: boolean }[] }
export interface Reached { at: [number, number]; name: string; minutes: number; change: number }
export interface StationSpot { name: string; at: [number, number] }
export interface BigHandle { zoom(by: number): void; fly(to: [number, number], zoom?: number, tilt?: boolean): void; fit(): void; north(): void }
interface Props {
  ground: Ground; lay: Lay; dark: boolean; label: string
  trains?: MapTrain[]; selected?: string; route?: MapRoute; train?: [number, number]
  reach?: { spots: Reached[]; limit: number; from: [number, number] }
  mark?: string
  padding?: { top: number; bottom: number }
  onView?(v: { box: [number, number, number, number]; zoom: number }): void
  onTrain?(t?: MapTrain): void
  onStation?(s: StationSpot): void
  onMark?(m: Landmark): void
  onSpot?(s: Reached): void
  onFail?(): void
  ref?: Ref<BigHandle>
}

const collection = (features: GeoJSON.Feature[]): GeoJSON.FeatureCollection => ({ type: 'FeatureCollection', features })
const point = (at: [number, number], properties: Record<string, unknown>, id?: string): GeoJSON.Feature => ({ type: 'Feature', id, geometry: { type: 'Point', coordinates: at }, properties })
const unpack = (a: number[], grid = 1000) => {
  let x = 0
  let y = 0
  const out: [number, number][] = []
  for (let i = 0; i < a.length; i += 2) out.push([(x += a[i]) / grid, (y += a[i + 1]) / grid])
  return out
}
let net: Promise<{ lines: GeoJSON.FeatureCollection; tunnels: GeoJSON.FeatureCollection }> | undefined
const loadNet = () => (net ??= fetch(geoFile('rail')).then((r) => r.json()).then((d: RailFile) => ({
  lines: collection((['0', '1', '2', '3'] as const).map((k) => ({ type: 'Feature', properties: { k: +k }, geometry: { type: 'MultiLineString', coordinates: (d[k] ?? []).map((a) => unpack(a)) } }))),
  tunnels: collection(d.t.map((t) => ({ type: 'Feature', properties: { id: t.id, name: t.name, km: t.km, sign: LANDMARKS.some((m) => m.id === t.id) }, geometry: { type: 'LineString', coordinates: unpack(t.l, 10_000) } }))),
})).catch((e) => { net = undefined; throw e }))
let stations: Promise<GeoJSON.FeatureCollection> | undefined
const loadStations = () => (stations ??= fetch(geoFile('stations')).then((r) => r.json()).then((d: [string, number, number, number][]) =>
  collection(d.map(([name, lo, la, rank]) => point([lo, la], { name, rank })))).catch((e) => { stations = undefined; throw e }))
const middle = (m: Landmark): [number, number] => (m.b ? [(m.a[0] + m.b[0]) / 2, (m.a[1] + m.b[1]) / 2] : m.a)
const MAIN = new Set(LANDMARKS.filter((m) => m.kind === 'tunnel' && !m.building && (m.km ?? 0) >= 25).map((m) => m.id))
const marksAt = (at: (m: Landmark) => [number, number]) => collection(LANDMARKS.map((m) => point(at(m), { main: MAIN.has(m.id), id: m.id, kind: m.building ? 'building' : m.kind, name: m.name, sub: m.km && !m.kmOpen ? `${String(m.km).replace('.', ',')} km` : m.year ? String(m.year) : '', z: m.z ?? 7 })))

/** Kleine Zeichen für Wahrzeichen, auf dem Gerät gemalt. So braucht es keine Bilddateien. */
const GLYPH: Record<string, string> = {
  tunnel: 'M7 25V16a9 9 0 0 1 18 0v9M12 25v-8a4 4 0 0 1 8 0v8M16 25v-4',
  building: 'M7 25V16a9 9 0 0 1 18 0v9M11 25l10-10M15 25l8-8',
  bridge: 'M5 13h22M7 13v12M25 13v12M12 25a4 4 0 0 1 8 0M16 13v8',
  line: 'M12 26 9 6M20 26l3-20M10 11h12M9.5 17h13M11 23h10',
  pass: 'M4 25 13 9l5 8 3-4 7 12z',
  view: 'M16 10c-6 0-10 6-10 6s4 6 10 6 10-6 10-6-4-6-10-6ZM16 13a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
}
function glyph(kind: string): ImageData {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')!
  g.scale(2, 2)
  g.fillStyle = kind === 'building' ? '#8a5200' : kind === 'line' || kind === 'pass' || kind === 'view' ? '#0a6b4f' : '#003399'
  g.strokeStyle = '#ffffff'
  g.lineWidth = 1.6
  g.beginPath()
  g.roundRect(1.5, 1.5, 29, 29, 9)
  g.fill()
  g.stroke()
  g.lineWidth = 2
  g.lineCap = g.lineJoin = 'round'
  g.stroke(new Path2D(GLYPH[kind]))
  return g.getImageData(0, 0, 64, 64)
}

export default function BigMap(props: Props) {
  const box = useRef<HTMLDivElement>(null)
  const map = useRef<Libre>(undefined)
  const p = useRef(props)
  p.current = props
  const api = useRef<{ sync(): void; tick(): void }>(undefined)

  const fit = () => {
    const m = map.current
    const { route, reach, padding } = p.current
    const pts = route ? [...route.lines.flatMap((l) => l.path), ...route.stops.map((s) => s.at)] : reach ? reach.spots.map((s) => s.at) : []
    if (!m || pts.length < 2) return
    const xs = pts.map((q) => q[0])
    const ys = pts.map((q) => q[1])
    m.fitBounds([[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]] as LngLatBoundsLike, { padding: { top: (padding?.top ?? 60) + 30, bottom: (padding?.bottom ?? 60) + 30, left: 40, right: 70 }, maxZoom: 13, duration: 900 })
  }
  useImperativeHandle(props.ref, () => ({
    zoom: (by) => map.current?.easeTo({ zoom: map.current.getZoom() + by, duration: 260 }),
    fly: (to, zoom = 12.5, tilt) => map.current?.flyTo({ center: to, zoom, pitch: tilt ? 62 : 0, bearing: tilt ? 25 : 0, duration: 2200, essential: true }),
    fit, north: () => map.current?.easeTo({ bearing: 0, pitch: 0, duration: 400 }),
  }))

  useEffect(() => {
    let m: Libre
    let alive = true
    try {
      const saved = JSON.parse(sessionStorage.getItem('rm-map') ?? 'null') as { c: [number, number]; z: number } | null
      m = new Libre({
        container: box.current!, style: mapStyle(p.current.dark, p.current.ground, p.current.lay.relief), center: saved?.c ?? [11.4, 48.2], zoom: saved?.z ?? (innerWidth < 700 ? 4.6 : 5.2),
        minZoom: 3.2, maxZoom: 18, maxPitch: 75, attributionControl: { compact: true }, dragRotate: true, fadeDuration: 150, maxBounds: [[-32, 29], [52, 73]], locale: { 'AttributionControl.ToggleAttribution': 'Quellen' },
      })
    } catch {
      p.current.onFail?.()
      return
    }
    map.current = m
    if (import.meta.env.DEV || location.hash.includes('debug')) (window as unknown as { map: Libre }).map = m
    const night = () => p.current.dark && p.current.ground === 'map'
    const layers = () => {
      const empty = { type: 'geojson' as const, data: collection([]) }
      for (const id of ['route', 'stops', 'stations', 'trains', 'me', 'reach', 'path']) if (!m.getSource(id)) m.addSource(id, empty)
      if (!m.getSource('marks')) m.addSource('marks', { type: 'geojson', data: marksAt(middle) })
      for (const k of Object.keys(GLYPH)) if (!m.hasImage(k)) m.addImage(k, glyph(k), { pixelRatio: 2 })
      const dark = night()
      const sat = p.current.ground === 'sat'
      const ink = dark || sat ? '#ffffff' : '#0b1f55'
      const halo = sat ? 'rgba(6,14,38,.9)' : dark ? '#0b1638' : '#ffffff'
      const route = dark || sat ? COLORS.routeDark : COLORS.route
      const before = m.getLayer('water-name') ? 'water-name' : undefined
      m.addLayer({ id: 'route-case', type: 'line', source: 'route', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': halo, 'line-width': ['interpolate', ['linear'], ['zoom'], 5, 7, 14, 13] } }, before)
      m.addLayer({ id: 'route', type: 'line', source: 'route', filter: ['!=', ['get', 'walk'], true], layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': route, 'line-width': ['interpolate', ['linear'], ['zoom'], 5, 4, 14, 7.5] } }, before)
      m.addLayer({ id: 'route-walk', type: 'line', source: 'route', filter: ['==', ['get', 'walk'], true], layout: { 'line-cap': 'round' }, paint: { 'line-color': route, 'line-width': 4, 'line-dasharray': [0.1, 1.8] } }, before)
      m.addLayer({ id: 'path', type: 'line', source: 'path', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': COLORS.routeDark, 'line-width': 6, 'line-opacity': 0.9 } }, before)
      const warm: ExpressionSpecification = ['interpolate', ['linear'], ['get', 'm'], 0, '#ffe066', 60, '#ffc400', 120, '#8fce5a', 240, '#1fa6a0', 360, '#2763d6', 600, '#5a2a9c']
      // Um jeden Bahnhof etwa 15 Kilometer Umkreis, so entsteht eine Fläche statt einer Punktwolke
      m.addLayer({ id: 'reach-area', type: 'circle', source: 'reach', layout: { 'circle-sort-key': ['-', 0, ['get', 'm']] }, paint: { 'circle-radius': ['interpolate', ['exponential', 2], ['zoom'], 3, 2.4, 11, 614], 'circle-color': warm, 'circle-opacity': dark ? 0.42 : 0.5, 'circle-blur': 0.3 } }, m.getLayer('border') ? 'border' : before)
      m.addLayer({ id: 'reach', type: 'circle', source: 'reach', layout: { 'circle-sort-key': ['-', 0, ['get', 'm']] }, paint: {
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 4, 1.2, 6, 2.6, 8, 5, 11, 10], 'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 5, 0, 7, 1], 'circle-stroke-color': halo, 'circle-color': warm,
      } })
      m.addLayer({ id: 'stations', type: 'circle', source: 'stations', filter: ['any', ['<=', ['get', 'rank'], 1], ['all', ['==', ['get', 'rank'], 2], ['>=', ['zoom'], 6]], ['all', ['==', ['get', 'rank'], 3], ['>=', ['zoom'], 8]], ['>=', ['zoom'], 9.6]], paint: {
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 4, ['match', ['get', 'rank'], 1, 3, 2], 10, ['match', ['get', 'rank'], [1, 2], 5, 3.4], 15, ['match', ['get', 'rank'], [1, 2], 9, 7]],
        'circle-color': dark ? '#0e1c47' : '#ffffff', 'circle-stroke-color': dark ? '#dfe7ff' : '#0b1f55', 'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 4, 1.2, 12, 2.4],
      } })
      m.addLayer({ id: 'station-names', type: 'symbol', source: 'stations', minzoom: 9, filter: ['any', ['all', ['<=', ['get', 'rank'], 2], ['>=', ['zoom'], 9]], ['all', ['==', ['get', 'rank'], 3], ['>=', ['zoom'], 10]], ['>=', ['zoom'], 11.6]], layout: { 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Bold'], 'text-size': ['interpolate', ['linear'], ['zoom'], 9, 11, 15, 14], 'text-variable-anchor': ['left', 'right', 'top', 'bottom'], 'text-radial-offset': 0.8, 'text-justify': 'auto', 'text-max-width': 10, 'symbol-sort-key': ['get', 'rank'] }, paint: { 'text-color': ink, 'text-halo-color': halo, 'text-halo-width': 1.6 } })
      // Die längsten Tunnel tragen ihr Zeichen schon auf der Europakarte, alles andere erst beim Näherkommen
      const big: ExpressionSpecification = ['==', ['get', 'main'], true]
      const signs = (id: string, filter: ExpressionSpecification, always: boolean) => m.addLayer({ id, type: 'symbol', source: 'marks', filter, layout: {
        'icon-image': ['get', 'kind'], 'icon-size': ['interpolate', ['linear'], ['zoom'], 4, 0.62, 10, 0.95], 'icon-allow-overlap': always, 'icon-offset': always ? [0, -20] : [0, 0], 'text-optional': true, 'text-font': ['Noto Sans Bold'], 'text-size': 12,
        'text-field': ['step', ['zoom'], '', 4.4, ['format', ['get', 'name'], { 'font-scale': 1 }, '\n', {}, ['get', 'sub'], { 'font-scale': 0.86 }]],
        'text-variable-anchor': ['top', 'left', 'right', 'bottom'], 'text-radial-offset': 1.35, 'text-justify': 'auto', 'text-max-width': 9,
      }, paint: { 'text-color': dark || sat ? '#ffe27a' : '#0a5c45', 'text-halo-color': halo, 'text-halo-width': 1.6 } })
      signs('marks', ['all', ['!', big], ['>=', ['zoom'], ['get', 'z']]], false)
      signs('marks-main', big, true)
      m.addLayer({ id: 'stops', type: 'circle', source: 'stops', paint: { 'circle-radius': ['case', ['get', 'major'], 6.5, 4], 'circle-color': dark ? '#0e1c47' : '#ffffff', 'circle-stroke-color': route, 'circle-stroke-width': ['case', ['get', 'major'], 3.2, 2] } })
      m.addLayer({ id: 'stop-names', type: 'symbol', source: 'stops', layout: { 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Bold'], 'text-size': ['case', ['get', 'major'], 14, 12], 'text-variable-anchor': ['left', 'right', 'top', 'bottom'], 'text-radial-offset': 0.9, 'text-justify': 'auto', 'symbol-sort-key': ['case', ['get', 'major'], 0, 1] }, paint: { 'text-color': ink, 'text-halo-color': halo, 'text-halo-width': 2 } })
      m.addLayer({ id: 'trains', type: 'circle', source: 'trains', paint: {
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 4, ['case', ['get', 'on'], 7, 3.4], 9, ['case', ['get', 'on'], 10, 6.5], 14, ['case', ['get', 'on'], 13, 9]],
        'circle-color': ['match', ['get', 's'], 'late', COLORS.late, 'good', COLORS.good, dark ? '#0e1c47' : '#ffffff'], 'circle-stroke-color': ['case', ['get', 'on'], COLORS.routeDark, ['==', ['get', 's'], 'plan'], COLORS.plan, dark ? '#0e1c47' : '#ffffff'], 'circle-stroke-width': ['case', ['get', 'on'], 4, 1.8],
      } })
      m.addLayer({ id: 'train-names', type: 'symbol', source: 'trains', minzoom: 7.5, layout: { 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Bold'], 'text-size': 12, 'text-variable-anchor': ['top', 'bottom', 'right', 'left'], 'text-radial-offset': 1.05, 'symbol-sort-key': ['case', ['get', 'on'], 0, 1] }, paint: { 'text-color': ink, 'text-halo-color': halo, 'text-halo-width': 1.8 } })
      m.addLayer({ id: 'me', type: 'circle', source: 'me', paint: { 'circle-radius': 9, 'circle-color': COLORS.routeDark, 'circle-stroke-color': '#0b1f55', 'circle-stroke-width': 3 } })
    }
    const set = (id: string, data: GeoJSON.FeatureCollection) => (m.getSource(id) as GeoJSONSource | undefined)?.setData(data)
    const show = (ids: string[], on: boolean) => ids.forEach((id) => m.getLayer(id) && m.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none'))
    const sync = () => {
      if (!m.getLayer('trains')) return
      const { route, lay, reach, train, mark } = p.current
      set('route', collection((route?.lines ?? []).map((l) => ({ type: 'Feature', properties: { walk: !!l.walk }, geometry: { type: 'LineString', coordinates: l.path } }))))
      set('stops', collection((route?.stops ?? []).map((s) => point(s.at, { name: s.name, major: s.major }))))
      set('me', collection(train ? [point(train, {})] : reach ? [point(reach.from, {})] : []))
      set('reach', collection((reach?.spots ?? []).filter((s) => s.minutes <= reach!.limit).sort((a, b) => b.minutes - a.minutes).map((s) => point(s.at, { m: s.minutes, name: s.name, c: s.change }))))
      show(['stations', 'station-names'], lay.stations && !reach)
      show(['marks', 'marks-main'], lay.marks && !reach)
      show(['trains', 'train-names', 'path'], lay.trains && !route && !reach)
      if (m.getLayer('marks') && mark) m.setLayoutProperty('marks', 'icon-allow-overlap', true)
    }
    let prepared: { t: MapTrain; path: Point[]; a: number; b: number }[] = []
    let from: MapTrain[] | undefined
    const tick = () => {
      const { trains, selected, lay, route, reach } = p.current
      if (!m.getLayer('trains') || !lay.trains || route || reach) return
      if (trains !== from) {
        from = trains
        prepared = (trains ?? []).map((t) => ({ t, path: t.path, a: Date.parse(t.dep), b: Date.parse(t.arr) }))
      }
      const now = Date.now()
      const live = prepared.filter((q) => now >= q.a - 60_000 && now <= q.b + 60_000)
      set('trains', collection(live.map((q) => point(along(q.path, (now - q.a) / (q.b - q.a || 1)) as [number, number], { id: q.t.id, name: q.t.name, s: !q.t.live ? 'plan' : q.t.delay >= 1 ? 'late' : 'good', on: q.t.id === selected }))))
      const chosen = prepared.find((q) => q.t.id === selected)
      set('path', collection(chosen ? [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: chosen.path } }] : []))
    }
    api.current = { sync, tick }
    const ready = () => {
      if (!alive || m.getLayer('trains')) return
      layers()
      loadNet().then((d) => { 
        if (!alive) return
        set('net', d.lines)
        set('tunnels', d.tunnels)
        // Das Zeichen sitzt auf der Strecke, nicht auf der Luftlinie zwischen den Portalen
        const paths = new Map(d.tunnels.features.map((f) => [f.properties!.id as string, (f.geometry as GeoJSON.LineString).coordinates as [number, number][]]))
        set('marks', marksAt((m) => (paths.has(m.id) ? along(paths.get(m.id)!, 0.5) as [number, number] : middle(m))))
       }, () => {})
      loadStations().then((d) => { if (alive) set('stations', d) }, () => {})
      sync()
      tick()
    }
    m.on('style.load', ready)
    const view = () => {
      const b = m.getBounds()
      const c = m.getCenter()
      try {
        if (!p.current.route) sessionStorage.setItem('rm-map', JSON.stringify({ c: [c.lng, c.lat], z: m.getZoom() }))
      } catch { /* gesperrter Speicher */ }
      p.current.onView?.({ box: [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()], zoom: m.getZoom() + 1 })
    }
    m.on('moveend', view)
    m.once('load', () => { view(); fit() })
    // Die Quellen stehen hinter dem kleinen i, sonst verdecken sie die Knöpfe
    m.once('idle', () => box.current?.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show'))
    m.on('click', (e) => {
      const r = 14
      const hit = (ids: string[]) => m.queryRenderedFeatures([[e.point.x - r, e.point.y - r], [e.point.x + r, e.point.y + r]], { layers: ids.filter((id) => m.getLayer(id)) })
        .map((f) => ({ f, d: f.geometry.type === 'Point' ? Math.hypot(m.project(f.geometry.coordinates as [number, number]).x - e.point.x, m.project(f.geometry.coordinates as [number, number]).y - e.point.y) : 0 })).sort((a, b) => a.d - b.d)[0]?.f
      const { onTrain, onStation, onMark, onSpot, trains, reach } = p.current
      const spot = hit(['reach'])
      if (spot) return onSpot?.(reach!.spots.find((s) => s.name === spot.properties.name && s.minutes === spot.properties.m)!)
      const train = hit(['trains'])
      if (train) return onTrain?.(trains?.find((t) => t.id === train.properties.id))
      const mark = hit(['marks-main', 'marks'])
      if (mark) return onMark?.(LANDMARKS.find((x) => x.id === mark.properties.id)!)
      const st = hit(['stations', 'station-names'])
      if (st && st.geometry.type === 'Point') return onStation?.({ name: String(st.properties.name), at: st.geometry.coordinates as [number, number] })
      onTrain?.(undefined)
    })
    // Ein einzelner fehlender Ausschnitt ist kein Grund, die Karte aufzugeben
    m.on('error', (e) => console.debug('[map]', e.error?.message))
    const clock = window.setInterval(() => document.visibilityState === 'visible' && tick(), 1000)
    return () => {
      alive = false
      window.clearInterval(clock)
      m.remove()
      map.current = undefined
    }
    // Die Karte lebt so lange wie das Element
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const { dark, ground, lay, route, reach, train, trains, selected } = props
  const first = useRef(true)
  useEffect(() => {
    if (first.current) { first.current = false; return }
    map.current?.setStyle(mapStyle(dark, ground, lay.relief), { diff: false })
    if (!lay.relief) map.current?.easeTo({ pitch: 0, bearing: 0, duration: 400 })
    else if ((map.current?.getPitch() ?? 0) < 20) map.current?.easeTo({ pitch: 55, duration: 700 })
  }, [dark, ground, lay.relief])
  useEffect(() => api.current?.sync(), [route, reach, train, lay, props.mark])
  useEffect(() => api.current?.tick(), [trains, selected])
  const shape = route ? `${route.lines.length}/${route.lines[0]?.path.length}/${route.lines[0]?.path[0]}` : reach ? `r${reach.from}` : ''
  useEffect(() => { if (shape && map.current?.loaded()) fit() }, [shape])
  return <div ref={box} className="big-map" role="application" aria-label={props.label} />
}
