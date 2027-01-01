import { useEffect, useImperativeHandle, useRef, type Ref } from 'react'
import type { MapTrain } from '../../shared/types.ts'
import { along, type Base, loadBase, loadRail, type Point, project, unproject } from '../lib/geo.ts'

export interface MapHandle { zoom(by: number): void }
export interface View { box: [w: number, s: number, e: number, n: number]; zoom: number }
export interface RouteOnMap { path: Point[]; stops: { x: number; y: number; name: string; major: boolean; past: boolean }[]; train?: Point }
interface Props {
  trains?: MapTrain[]
  selected?: string
  onSelect?(t?: MapTrain): void
  onView?(v: View): void
  route?: RouteOnMap
  start?: { lon: number; lat: number; scale: number }
  label: string
  ref?: Ref<MapHandle>
}

type Prepared = { t: MapTrain; path: Point[]; a: number; b: number }
const css = (el: Element, n: string) => getComputedStyle(el).getPropertyValue(n).trim()

/** Letzter Ausschnitt der großen Karte, damit sie nach einem Ausflug zum Zug gleich aussieht */
let remembered: { x: number; y: number; k: number } | undefined

export function RailMap({ trains, selected, onSelect, onView, route, start, label, ref }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const props = useRef({ trains, selected, onSelect, onView, route })
  props.current = { trains, selected, onSelect, onView, route }
  const api = useRef<{ zoom(by: number, x?: number, y?: number): void; dirty(): void; prepare(): void; fit(): void }>(undefined)
  useImperativeHandle(ref, () => ({ zoom: (by) => api.current?.zoom(by) }))

  useEffect(() => {
    const el = canvas.current!
    const ctx = el.getContext('2d')!
    const still = document.createElement('canvas')
    const sctx = still.getContext('2d')!
    const interactive = !!props.current.onSelect
    let W = 0
    let H = 0
    let dpr = 1
    const c0 = project(start?.lon ?? 11.5, start?.lat ?? 48.8)
    const view = interactive && remembered ? { ...remembered } : { x: c0[0], y: c0[1], k: start?.scale ?? 4 }
    let drawn = { ...view, W: 0, H: 0 }
    let base: Base | undefined
    let rail: Awaited<ReturnType<typeof loadRail>> | undefined
    let frame = 0
    let settle = 0
    let list: Prepared[] = []
    let gone = false

    const toScreen = (p: Point): Point => [(p[0] - view.x) * view.k + W / 2, (p[1] - view.y) * view.k + H / 2]
    const limit = () => {
      view.k = Math.min(260, Math.max(Math.max(W, 300) / 620, view.k))
      const [x0, y0] = project(-13, 71)
      const [x1, y1] = project(42, 34)
      view.x = Math.min(x1, Math.max(x0, view.x))
      view.y = Math.min(y1, Math.max(y0, view.y))
    }
    const color = {} as Record<string, string>
    const readColors = () => {
      for (const n of ['map-sea', 'map-land', 'map-border', 'map-rail', 'map-tunnel', 'map-label', 'map-route', 'bad', 'good', 'ink', 'paper', 'yellow', 'm-highspeed', 'm-longdistance', 'm-night', 'm-regional', 'm-suburban', 'm-local']) color[n] = css(el, `--${n}`)
    }
    /** Land, Gleise und Orte ändern sich nur mit dem Ausschnitt und werden als Bild gehalten. */
    const paintStill = () => {
      const pw = Math.round(W * dpr)
      const ph = Math.round(H * dpr)
      if (still.width !== pw || still.height !== ph) {
        still.width = pw
        still.height = ph
      }
      const g = sctx
      g.setTransform(1, 0, 0, 1, 0, 0)
      g.fillStyle = color['map-sea']
      g.fillRect(0, 0, pw, ph)
      const k = view.k * dpr
      const world = () => g.setTransform(k, 0, 0, k, pw / 2 - view.x * k, ph / 2 - view.y * k)
      if (base) {
        world()
        g.fillStyle = color['map-land']
        g.fill(base.land, 'evenodd')
        g.lineWidth = 1 / view.k
        g.strokeStyle = color['map-border']
        g.stroke(base.land)
        g.fillStyle = color['map-sea']
        g.fill(base.lakes)
      }
      if (rail) {
        world()
        g.strokeStyle = color['map-rail']
        g.lineJoin = 'round'
        const show = view.k < 3 ? 2 : view.k < 7 ? 3 : 4
        for (let i = show - 1; i >= 0; i--) {
          g.globalAlpha = [1, 0.75, 0.55, 0.4][i]
          g.lineWidth = [1.7, 1.2, 0.9, 0.7][i] / view.k
          g.stroke(rail.lines[i])
        }
        g.globalAlpha = 1
        // Lange Tunnel sind Hauptachsen und deshalb in jeder Größe zu sehen: dunkles Band, helle Striche
        const w = Math.min(6, 3.4 + view.k * 0.12)
        for (const long of view.k < 9 ? rail.tunnels.slice(0, 1) : rail.tunnels) {
          g.setLineDash([])
          g.lineWidth = w / view.k
          g.strokeStyle = color['map-tunnel']
          g.stroke(long)
          g.lineWidth = (w - 2.2) / view.k
          g.strokeStyle = color['map-land']
          g.setLineDash([3 / view.k, 2.4 / view.k])
          g.stroke(long)
        }
        g.setLineDash([])
      }
      if (base) {
        g.setTransform(dpr, 0, 0, dpr, 0, 0)
        g.font = `600 12px "Sofia Sans Condensed Variable", sans-serif`
        g.textBaseline = 'middle'
        const taken: [number, number, number, number][] = (props.current.route?.stops ?? []).map((s) => {
          const [x, y] = toScreen([s.x, s.y])
          return [x - 70, y - 12, x + 100, y + 12]
        })
        const max = view.k < 2 ? 2 : view.k < 3.5 ? 3 : view.k < 6 ? 5 : view.k < 12 ? 7 : 10
        for (const c of base.cities) {
          if (c.rank > max) continue
          const [x, y] = toScreen([c.x, c.y])
          if (x < -40 || y < -10 || x > W + 40 || y > H + 10) continue
          const w = g.measureText(c.name).width
          const box: [number, number, number, number] = [x - 6, y - 9, x + w + 12, y + 9]
          if (taken.some((b) => b[0] < box[2] && b[2] > box[0] && b[1] < box[3] && b[3] > box[1])) continue
          taken.push(box)
          g.fillStyle = color['map-label']
          g.beginPath()
          g.arc(x, y, 1.8, 0, 7)
          g.fill()
          g.lineWidth = 3
          g.strokeStyle = color['map-land']
          g.lineJoin = 'round'
          g.strokeText(c.name, x + 6, y)
          g.fillText(c.name, x + 6, y)
        }
      }
      drawn = { ...view, W, H }
    }
    const paint = () => {
      frame = 0
      if (!W || !H || gone) return
      const g = ctx
      g.setTransform(1, 0, 0, 1, 0, 0)
      g.fillStyle = color['map-sea']
      g.fillRect(0, 0, el.width, el.height)
      const r = view.k / drawn.k
      if (drawn.W) g.setTransform(r, 0, 0, r, (W / 2 + (drawn.x - view.x) * view.k - (drawn.W / 2) * r) * dpr, (H / 2 + (drawn.y - view.y) * view.k - (drawn.H / 2) * r) * dpr)
      g.drawImage(still, 0, 0)
      g.setTransform(dpr, 0, 0, dpr, 0, 0)
      const now = Date.now()
      const { route: rt, selected: sel } = props.current
      if (rt) drawRoute(g, rt)
      const chosen = sel ? list.find((p) => p.t.id === sel) : undefined
      if (chosen) {
        // Die Strecke des gewählten Zuges bis zum nächsten Halt
        g.beginPath()
        chosen.path.forEach((p, i) => (i ? g.lineTo(...toScreen(p)) : g.moveTo(...toScreen(p))))
        g.lineWidth = 5
        g.lineCap = 'round'
        g.strokeStyle = color.yellow
        g.stroke()
      }
      for (const p of chosen ? [...list.filter((q) => q !== chosen), chosen] : list) {
        if (now < p.a - 60_000 || now > p.b + 60_000) continue
        const [x, y] = toScreen(along(p.path, (now - p.a) / (p.b - p.a || 1)))
        if (x < -20 || y < -20 || x > W + 20 || y > H + 20) continue
        const big = p.t.id === sel
        const R = big ? 8 : view.k < 3 ? 3.6 : 5
        const c = color['m-highspeed']
        const lateTrain = p.t.live && p.t.delay >= 1
        g.beginPath()
        g.arc(x, y, R + (big ? 3 : 1.6), 0, 7)
        g.fillStyle = big ? color.ink : color.paper
        g.fill()
        g.beginPath()
        g.arc(x, y, R, 0, 7)
        g.fillStyle = big ? color.yellow : lateTrain ? color.bad : p.t.live ? color.good : color.paper
        g.fill()
        if (!p.t.live && !big) {
          g.lineWidth = 1.6
          g.strokeStyle = c
          g.stroke()
        }
        if (big || view.k > 14) {
          g.font = `700 ${big ? 14 : 12}px "Sofia Sans Condensed Variable", sans-serif`
          g.textBaseline = 'middle'
          g.lineWidth = 4
          g.strokeStyle = color['map-land']
          g.lineJoin = 'round'
          g.strokeText(p.t.name, x + R + 5, y)
          g.fillStyle = color.ink
          g.fillText(p.t.name, x + R + 5, y)
        }
      }
    }
    const drawRoute = (g: CanvasRenderingContext2D, rt: RouteOnMap) => {
      g.beginPath()
      rt.path.forEach((p, i) => {
        const [x, y] = toScreen(p)
        if (i) g.lineTo(x, y)
        else g.moveTo(x, y)
      })
      g.lineJoin = 'round'
      g.lineCap = 'round'
      g.lineWidth = 7
      g.strokeStyle = color['map-land']
      g.stroke()
      g.lineWidth = 3.6
      g.strokeStyle = color['map-route']
      g.stroke()
      if (rt.train) {
        const [x, y] = toScreen(rt.train)
        g.beginPath()
        g.arc(x, y, 9, 0, 7)
        g.fillStyle = color.yellow
        g.fill()
        g.lineWidth = 3
        g.strokeStyle = color.ink
        g.stroke()
      }
      const taken: [number, number, number, number][] = []
      if (rt.train) {
        const [x, y] = toScreen(rt.train)
        taken.push([x - 12, y - 10, x + 12, y + 10])
      }
      g.font = `700 13px "Sofia Sans Condensed Variable", sans-serif`
      g.textBaseline = 'middle'
      // Erst alle Punkte, dann die Namen: Start und Ziel zuerst, jeder in der ersten freien Lage
      const spots = rt.stops.map((s) => ({ s, p: toScreen([s.x, s.y]) }))
      for (const { s, p: [x, y] } of spots) {
        g.beginPath()
        g.arc(x, y, s.major ? 5 : 3, 0, 7)
        g.fillStyle = color.paper
        g.fill()
        g.lineWidth = s.major ? 2.4 : 1.6
        g.strokeStyle = color['map-route']
        g.stroke()
        if (s.major) taken.push([x - 6, y - 6, x + 6, y + 6])
      }
      for (const { s, p: [x, y] } of [...spots].sort((a, b) => +b.s.major - +a.s.major)) {
        const w = g.measureText(s.name).width
        const places: [number, number][] = [[x + 9, y], [x - w - 9, y], [x - w / 2, y - 15], [x - w / 2, y + 15]]
        const free = (bx: number, by: number) => bx > 2 && bx + w < W - 2 && by > 8 && by < H - 8 && !taken.some((b) => b[0] < bx + w + 3 && b[2] > bx - 3 && b[1] < by + 8 && b[3] > by - 8)
        const at = places.find(([bx, by]) => free(bx, by)) ?? (s.major ? [Math.max(3, Math.min(W - w - 3, x - w / 2)), y > H / 2 ? y - 15 : y + 15] as [number, number] : undefined)
        if (!at) continue
        taken.push([at[0] - 3, at[1] - 8, at[0] + w + 3, at[1] + 8])
        g.lineWidth = 4
        g.lineJoin = 'round'
        g.strokeStyle = color['map-land']
        g.strokeText(s.name, at[0], at[1])
        g.fillStyle = color.ink
        g.fillText(s.name, at[0], at[1])
      }
    }
    const dirty = () => { frame ||= requestAnimationFrame(paint) }
    const redraw = () => {
      paintStill()
      dirty()
    }
    const moved = () => {
      limit()
      dirty()
      window.clearTimeout(settle)
      settle = window.setTimeout(() => {
        if (interactive) remembered = { ...view }
        redraw()
        const [w, n] = unproject(view.x - W / 2 / view.k, view.y - H / 2 / view.k)
        const [e, s] = unproject(view.x + W / 2 / view.k, view.y + H / 2 / view.k)
        props.current.onView?.({ box: [w, s, e, n], zoom: Math.log2((view.k * 4096) / 256) })
      }, 140)
    }
    const zoomBy = (by: number, x = W / 2, y = H / 2) => {
      const wx = view.x + (x - W / 2) / view.k
      const wy = view.y + (y - H / 2) / view.k
      view.k *= by
      limit()
      view.x = wx - (x - W / 2) / view.k
      view.y = wy - (y - H / 2) / view.k
      moved()
    }
    const fit = () => {
      const rt = props.current.route
      if (!rt || !W) return
      const xs = [...rt.path.map((p) => p[0]), ...rt.stops.map((s) => s.x)]
      const ys = [...rt.path.map((p) => p[1]), ...rt.stops.map((s) => s.y)]
      const [a, b, c, d] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
      view.x = (a + b) / 2
      view.y = (c + d) / 2
      view.k = Math.min((W - 90) / (b - a || 0.5), (H - 50) / (d - c || 0.5), 120)
      redraw()
    }
    const prepare = () => {
      list = (props.current.trains ?? []).map((t) => ({ t, path: t.path.map(([lo, la]) => project(lo, la)), a: Date.parse(t.dep), b: Date.parse(t.arr) }))
      dirty()
    }
    api.current = { zoom: zoomBy, dirty, prepare, fit }

    const resize = new ResizeObserver(() => {
      const r = el.getBoundingClientRect()
      W = r.width
      H = r.height
      dpr = Math.min(2.5, window.devicePixelRatio || 1)
      el.width = Math.round(W * dpr)
      el.height = Math.round(H * dpr)
      if (props.current.route) fit()
      else moved()
      paintStill()
      dirty()
    })
    readColors()
    resize.observe(el)
    loadBase().then((b) => { base = b; redraw() }, () => {})
    loadRail().then((r) => { rail = r; redraw() }, () => {})
    document.fonts?.ready.then(() => W && redraw())
    const themed = new MutationObserver(() => { readColors(); redraw() })
    themed.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    prepare()
    const tick = window.setInterval(() => { if (list.length && document.visibilityState === 'visible') dirty() }, 1000)

    /* Gesten */
    const down = new Map<number, Point>()
    let travelled = 0
    const local = (e: PointerEvent): Point => {
      const r = el.getBoundingClientRect()
      return [e.clientX - r.left, e.clientY - r.top]
    }
    const onDown = (e: PointerEvent) => {
      el.setPointerCapture(e.pointerId)
      down.set(e.pointerId, local(e))
      if (down.size === 1) travelled = 0
    }
    const onMove = (e: PointerEvent) => {
      const old = down.get(e.pointerId)
      if (!old) return
      const p = local(e)
      if (down.size === 1) {
        view.x -= (p[0] - old[0]) / view.k
        view.y -= (p[1] - old[1]) / view.k
        travelled += Math.hypot(p[0] - old[0], p[1] - old[1])
        down.set(e.pointerId, p)
        moved()
      } else {
        const other = [...down].find(([id]) => id !== e.pointerId)![1]
        const before = Math.hypot(old[0] - other[0], old[1] - other[1])
        const after = Math.hypot(p[0] - other[0], p[1] - other[1])
        travelled += 20
        down.set(e.pointerId, p)
        if (before > 0) zoomBy(after / before, (p[0] + other[0]) / 2, (p[1] + other[1]) / 2)
      }
    }
    const onUp = (e: PointerEvent) => {
      const p = down.get(e.pointerId)
      down.delete(e.pointerId)
      if (!p || down.size || travelled > 9 || e.type !== 'pointerup') return
      const now = Date.now()
      let hit: MapTrain | undefined
      let near = 26
      for (const q of list) {
        if (now < q.a - 60_000 || now > q.b + 60_000) continue
        const [x, y] = toScreen(along(q.path, (now - q.a) / (q.b - q.a || 1)))
        const d = Math.hypot(x - p[0], y - p[1])
        if (d < near) {
          near = d
          hit = q.t
        }
      }
      props.current.onSelect?.(hit)
      dirty()
    }
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const [x, y] = local(e as unknown as PointerEvent)
      zoomBy(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0016)), x, y)
    }
    if (interactive) {
      el.addEventListener('pointerdown', onDown)
      el.addEventListener('pointermove', onMove)
      el.addEventListener('pointerup', onUp)
      el.addEventListener('pointercancel', onUp)
      el.addEventListener('wheel', onWheel, { passive: false })
    }
    return () => {
      gone = true
      cancelAnimationFrame(frame)
      window.clearTimeout(settle)
      window.clearInterval(tick)
      resize.disconnect()
      themed.disconnect()
      el.removeEventListener('pointerdown', onDown)
      el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerup', onUp)
      el.removeEventListener('pointercancel', onUp)
      el.removeEventListener('wheel', onWheel)
    }
    // Die Karte lebt so lange wie das Element, Änderungen kommen über props.current
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => api.current?.prepare(), [trains])
  useEffect(() => api.current?.dirty(), [selected])
  const shape = route ? `${route.path.length}/${route.path[0]}` : ''
  useEffect(() => api.current?.fit(), [shape])
  useEffect(() => api.current?.dirty(), [route])

  return <canvas ref={canvas} className={`rail-map${onSelect ? ' is-live' : ''}`} role="img" aria-label={label} />
}
