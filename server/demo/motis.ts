/** Bildet die benötigten MOTIS-Antworten aus dem Demonetz nach, inklusive einfachem Routenplaner. */
import { UpstreamError } from '../http.ts'
import type { Backend, MBoard, MItinerary, MLeg, MMatch, MPlace, MPlan, MSegment, MStopTime } from '../motis.ts'
import { minTurn } from '../turnaround.ts'
import { type DemoLine, LINES, LINKS, STATIONS } from './network.ts'

const MIN = 60_000
const DAY = 1440 * MIN
const iso = (t: number) => new Date(t).toISOString()
function hash(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  h ^= h >>> 15
  h = Math.imul(h, 2246822507)
  h ^= h >>> 13
  return (h >>> 0) / 4294967296
}

interface Stop { k: string; arr?: number; dep?: number; dA: number; dD: number; track: string; planTrack: string; skip?: boolean }
interface Run { id: string; line: DemoLine; name: string; number: number; stops: Stop[]; cancelled: boolean; cause?: [string, string, string]; live: boolean }

const CAUSES: [cause: string, title: string, text: string][] = [
  ['TECHNICAL_PROBLEM', 'Technische Störung am Zug', 'Der Zug musste außerplanmäßig halten, damit eine Störung behoben werden konnte.'],
  ['TECHNICAL_PROBLEM', 'Defekt an einem Signal', 'Züge fahren im betroffenen Abschnitt langsamer.'],
  ['CONSTRUCTION', 'Bauarbeiten', 'Wegen Gleisbauarbeiten steht nur ein Gleis zur Verfügung.'],
  ['WEATHER', 'Schnee und Eis', 'Vereiste Weichen verlängern die Fahrzeit.'],
  ['POLICE_ACTIVITY', 'Polizeieinsatz', 'Die Strecke war vorübergehend gesperrt.'],
  ['MEDICAL_EMERGENCY', 'Ärztliche Versorgung eines Fahrgastes', 'Der Zug hat länger gehalten.'],
]

const midnight = (t: number) => Math.floor(t / DAY) * DAY
const memo = new Map<string, Run>()
const dayIndex = new Map<number, Run[]>()

function offsets(line: DemoLine, back: boolean): { k: string; a: number; d: number }[] {
  const s = back ? line.stops.map((_, i, all) => {
    const j = all.length - 1 - i
    return [all[j][0], i === 0 ? 0 : all[j + 1][1], all[j][2]] as [string, number, number]
  }) : line.stops
  let t = 0
  return s.map(([k, run, dwell], i) => {
    const a = t + run
    t = a + (i === 0 || i === s.length - 1 ? 0 : dwell)
    return { k, a, d: t }
  })
}

const NEAR = 6 * 60 * MIN
const TURN: Record<string, string> = { SUBURBAN: 'suburban', REGIONAL_FAST_RAIL: 'regional' }
function build(li: number, back: boolean, n: number, day: number): Run | undefined {
  const line = LINES[li]
  const start = line.first + n * line.every + (back ? line.back ?? 0 : 0)
  if (n < 0 || line.first + n * line.every > line.last) return undefined
  const id = `demo_${new Date(day).toISOString().slice(0, 10).replace(/-/g, '')}_${li}_${back ? 'b' : 'a'}_${n}`
  const hit = memo.get(id)
  if (hit) return hit
  const off = offsets(line, back)
  const base = day + start * MIN
  const number = line.num + n * 2 + (back ? 1 : 0)
  const r = hash(id)
  const cancelled = r > 0.98
  const short = line.mode === 'SUBURBAN' || line.mode === 'REGIONAL_FAST_RAIL'
  const severe = r > (short ? 0.95 : 0.87) && !cancelled
  const minor = r > 0.55 && !severe && !cancelled
  const cause = severe || cancelled ? CAUSES[Math.floor(hash(id + 'c') * CAUSES.length)] : undefined
  const hot = 1 + Math.floor(hash(id + 'h') * Math.max(1, off.length - 2))
  // Verspätung aus der vorigen Fahrt derselben Garnitur
  let d = 0
  const feeder = previous(li, back, day, start)
  if (feeder && !feeder.cancelled) {
    const last = feeder.stops.at(-1)!
    d = Math.max(0, Math.round((last.arr! + last.dA * MIN - base) / MIN) + minTurn(TURN[line.mode] ?? 'highspeed'))
  }
  const stops = off.map((o, i): Stop => {
    const plan = String(1 + Math.floor(hash(`${li}${o.k}${off.length > 5 && i > 0 && i < off.length - 1 ? back : ''}`) * (o.k === 'WIE' || o.k === 'MUC' || o.k === 'ZRH' ? 12 : 8)))
    if (i > 0) {
      if (severe && i === hot) d += (short ? 5 : 9) + Math.floor(hash(id + 'x') * (short ? 9 : 34))
      else if (minor && hash(id + i) > 0.6) d += 1 + Math.floor(hash(id + 'm' + i) * 4)
      else if (d > 0 && hash(id + 'r' + i) > 0.5) d = Math.max(0, d - 1 - Math.floor(hash(id + 'q' + i) * 3))
    }
    const moved = hash(id + o.k + 't') > 0.93 && i > 0
    return {
      k: o.k, arr: i > 0 ? base + o.a * MIN : undefined, dep: i < off.length - 1 ? base + o.d * MIN : undefined, dA: d, dD: d,
      planTrack: plan, track: moved ? String((Number(plan) % 8) + 1) : plan,
    }
  })
  if (hash(id + 'z') > 0.965 && stops.length > 4) stops[2].skip = true
  const run: Run = { id, line, name: line.line ?? `${line.cat} ${number}`, number, stops, cancelled, cause, live: hash(id + 'l') > 0.06 }
  if (memo.size > 6000) memo.clear()
  memo.set(id, run)
  return run
}
function previous(li: number, back: boolean, day: number, start: number): Run | undefined {
  const line = LINES[li]
  if (line.every >= 1440) return undefined
  const off = offsets(line, !back)
  const total = off.at(-1)!.a
  const shift = !back ? line.back ?? 0 : 0
  const m = Math.floor((start - minTurn(TURN[line.mode] ?? 'highspeed') - total - shift - line.first) / line.every)
  return m >= 0 && m < 200 ? build(li, !back, m, day) : undefined
}
function runs(day: number): Run[] {
  let list = dayIndex.get(day)
  if (!list) {
    list = []
    LINES.forEach((line, li) => {
      for (let n = 0; line.first + n * line.every <= line.last; n++) for (const b of [false, true]) list!.push(build(li, b, n, day)!)
    })
    if (dayIndex.size > 6) dayIndex.clear()
    dayIndex.set(day, list)
  }
  return list
}
const around = (t: number, days = 1) => [...Array(days + 2)].flatMap((_, i) => runs(midnight(t) + (i - 1) * DAY))
function runById(id: string): Run | undefined {
  const m = id.match(/^demo_(\d{4})(\d\d)(\d\d)_(\d+)_([ab])_(\d+)$/)
  return m ? build(+m[4], m[5] === 'b', +m[6], Date.UTC(+m[1], +m[2] - 1, +m[3])) : undefined
}

function place(k: string): MPlace {
  const [name, lat, lon] = STATIONS[k]
  return { name, stopId: `demo_${k}`, lat, lon }
}
/** Echtzeit gibt es nur für Züge, die bald fahren oder unterwegs sind. */
const hasLive = (r: Run, now: number) => r.live && r.stops[0].dep! - now < NEAR && now - (r.stops.at(-1)!.arr! + 60 * MIN) < NEAR
function call(r: Run, i: number, now: number): MPlace {
  const s = r.stops[i]
  const live = hasLive(r, now)
  const why = (t: number) => (!live ? 'NO_RT_DATA' : t <= now ? 'OBSERVED' : 'PREDICTED')
  const p = place(s.k)
  if (s.arr !== undefined) {
    const t = s.arr + (live ? s.dA : 0) * MIN
    Object.assign(p, { scheduledArrival: iso(s.arr), arrival: iso(t), arrivalTimestampReason: why(t) })
  }
  if (s.dep !== undefined) {
    const t = s.dep + (live ? s.dD : 0) * MIN
    Object.assign(p, { scheduledDeparture: iso(s.dep), departure: iso(t), departureTimestampReason: why(t) })
  }
  return { ...p, scheduledTrack: s.planTrack, track: live ? s.track : s.planTrack, cancelled: live && (r.cancelled || !!s.skip) }
}
export function encode(points: [number, number][], precision: number): string {
  const f = 10 ** precision
  let out = ''
  let pa = 0
  let po = 0
  const one = (v: number) => {
    let n = v < 0 ? -v * 2 - 1 : v * 2
    while (n >= 32) {
      out += String.fromCharCode((n % 32) + 32 + 63)
      n = Math.floor(n / 32)
    }
    out += String.fromCharCode(n + 63)
  }
  for (const [lat, lon] of points) {
    const a = Math.round(lat * f)
    const o = Math.round(lon * f)
    one(a - pa)
    one(o - po)
    pa = a
    po = o
  }
  return out
}
function common(r: Run, now: number) {
  const live = hasLive(r, now)
  const alerts = r.cause && live
    ? [{ cause: r.cause[0], effect: r.cancelled ? 'NO_SERVICE' : 'SIGNIFICANT_DELAYS', headerText: r.cause[1], descriptionText: r.cause[2] }] : undefined
  return {
    mode: r.line.mode, realTime: live, agencyName: r.line.op, routeShortName: r.line.line ?? r.line.cat, displayName: r.name, tripShortName: String(r.number),
    routeColor: r.line.color, routeTextColor: r.line.color ? 'FFFFFF' : undefined, tripId: r.id, headsign: STATIONS[r.stops.at(-1)!.k][0],
    tripFrom: place(r.stops[0].k), tripTo: place(r.stops.at(-1)!.k), cancelled: live && r.cancelled, source: 'demo', alerts,
  }
}
function leg(r: Run, a: number, b: number, now: number): MLeg {
  const from = call(r, a, now)
  const to = call(r, b, now)
  return {
    ...common(r, now), from, to, startTime: from.departure!, endTime: to.arrival!,
    duration: (Date.parse(to.arrival!) - Date.parse(from.departure!)) / 1000, bikesAllowed: r.line.mode !== 'HIGHSPEED_RAIL' || r.line.cat === 'RJX',
    reservation: ['TGV', 'EST', 'FR', 'AVE', 'NJ', 'EIP'].includes(r.line.cat) ? 'COMPULSORY' : 'NONE',
    intermediateStops: r.stops.slice(a + 1, b).map((_, i) => call(r, a + 1 + i, now)),
    legGeometry: { points: encode(r.stops.slice(a, b + 1).map((s) => [STATIONS[s.k][1], STATIONS[s.k][2]]), 5), precision: 5, length: b - a + 1 },
  }
}
function walk(a: string, b: string, start: number, minutes: number, meters: number): MLeg {
  return {
    mode: 'WALK', from: { ...place(a), departure: iso(start), scheduledDeparture: iso(start) }, to: { ...place(b), arrival: iso(start + minutes * MIN), scheduledArrival: iso(start + minutes * MIN) },
    startTime: iso(start), endTime: iso(start + minutes * MIN), duration: minutes * 60, distance: meters,
  }
}

type Piece = { r: Run; a: number; b: number } | { walk: [string, string, number, number]; at: number }
interface Filter { modes?: Set<string>; max: number; buffer: number; bike?: boolean; nores?: boolean }

/** Verbindungsscan: alle Fahrabschnitte nach Abfahrt sortiert, früheste Ankunft je Bahnhof. */
function earliest(from: string, to: string, t0: number, f: Filter, now: number): Piece[] | undefined {
  type Con = { r: Run; i: number; j: number; dep: number; arr: number }
  const cons: Con[] = []
  for (const r of around(t0)) {
    if (f.modes && !f.modes.has(r.line.mode)) continue
    if (f.bike && r.line.mode === 'HIGHSPEED_RAIL' && r.line.cat !== 'RJX') continue
    if (f.nores && ['TGV', 'EST', 'FR', 'AVE', 'NJ', 'EIP'].includes(r.line.cat)) continue
    if (r.cancelled && hasLive(r, now)) continue
    if (r.stops.at(-1)!.arr! < t0 || r.stops[0].dep! > t0 + DAY) continue
    const shift = hasLive(r, now) ? 1 : 0
    let i = 0
    for (let j = 1; j < r.stops.length; j++) {
      if (shift && r.stops[j].skip) continue
      cons.push({ r, i, j, dep: r.stops[i].dep! + shift * r.stops[i].dD * MIN, arr: r.stops[j].arr! + shift * r.stops[j].dA * MIN })
      i = j
    }
  }
  cons.sort((x, y) => x.dep - y.dep || x.arr - y.arr)
  const best = new Map<string, { t: number; rides: number; via?: Piece; from?: string }>()
  const reach = (k: string, t: number, rides: number, via?: Piece, src?: string) => {
    const old = best.get(k)
    if (old && old.t <= t) return
    best.set(k, { t, rides, via, from: src })
    if (via && 'walk' in via) return
    for (const [x, y, m, d] of LINKS) {
      const o = x === k ? y : y === k ? x : undefined
      if (o) reach(o, t + m * MIN, rides, { walk: [k, o, m, d], at: t }, k)
    }
  }
  reach(from, t0, 0)
  const aboard = new Map<string, { i: number; k: string; rides: number }>()
  for (const c of cons) {
    if (c.dep < t0) continue
    const goal = best.get(to)
    if (goal && c.dep >= goal.t) break
    const k = c.r.stops[c.i].k
    let on = aboard.get(c.r.id)
    if (!on) {
      const b = best.get(k)
      const change = b?.via && !('walk' in b.via) ? (5 + f.buffer) * MIN : 0
      if (b && b.t + change <= c.dep && b.rides <= f.max) {
        on = { i: c.i, k, rides: b.rides + 1 }
        aboard.set(c.r.id, on)
      }
    }
    if (on) reach(c.r.stops[c.j].k, c.arr, on.rides, { r: c.r, a: on.i, b: c.j }, on.k)
  }
  if (!best.has(to)) return undefined
  const path: Piece[] = []
  let k = to
  for (let guard = 0; k !== from && guard < 20; guard++) {
    const b = best.get(k)!
    if (!b.via) return undefined
    path.unshift(b.via)
    k = b.from!
  }
  return path
}

function itinerary(path: Piece[], now: number): MItinerary {
  const legs = path.map((p, i) => {
    if (!('walk' in p)) return leg(p.r, p.a, p.b, now)
    const next = path[i + 1]
    const at = i === 0 && next && !('walk' in next) ? Date.parse(call(next.r, next.a, now).departure!) - (p.walk[2] + 3) * MIN : p.at
    return walk(p.walk[0], p.walk[1], at, p.walk[2], p.walk[3])
  })
  const id = path.map((p) => ('walk' in p ? `w.${p.walk[0]}.${p.walk[1]}` : `${p.r.id}.${p.a}.${p.b}`)).join('~')
  const rides = legs.filter((l) => l.tripId).length
  return {
    id, startTime: legs[0].startTime, endTime: legs.at(-1)!.endTime, transfers: rides - 1, legs,
    duration: (Date.parse(legs.at(-1)!.endTime) - Date.parse(legs[0].startTime)) / 1000,
  }
}

const nearestKey = (lat: number, lon: number) =>
  Object.entries(STATIONS).map(([k, s]) => ({ k, d: Math.hypot(s[1] - lat, (s[2] - lon) * Math.cos((lat * Math.PI) / 180)) })).sort((a, b) => a.d - b.d)
function key(id: string): string | undefined {
  if (id.startsWith('demo_')) return STATIONS[id.slice(5)] ? id.slice(5) : undefined
  const [lat, lon] = id.replace('stop:', '').split(',').map(Number)
  if (Number.isFinite(lat) && Number.isFinite(lon)) return nearestKey(lat, lon)[0].k
  return undefined
}
const match = (k: string): MMatch => {
  const [name, lat, lon, country, area] = STATIONS[k]
  const modes = [...new Set(LINES.filter((l) => l.stops.some((s) => s[0] === k)).map((l) => l.mode))]
  return { type: 'STOP', id: `demo_${k}`, name, lat, lon, country, modes, score: 0, areas: [{ name: area, adminLevel: 6, matched: false, default: true }] }
}
const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, ' ').trim()
const ALIAS: Record<string, string> = { vienna: 'wien', munich: 'munchen', prague: 'praha', prag: 'praha', venedig: 'venezia', mailand: 'milano', rom: 'roma', florenz: 'firenze', brussel: 'bruxelles', kopenhagen: 'kobenhavn', warschau: 'warszawa', genf: 'geneve', lissabon: 'lisboa', cologne: 'koln' }

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

export const demo: Backend = {
  demo: true,
  async geocode(text) {
    let t = fold(text)
    for (const [a, b] of Object.entries(ALIAS)) if (t.startsWith(a)) t = t.replace(a, b)
    return Object.keys(STATIONS)
      .map((k) => ({ k, n: fold(STATIONS[k][0]), i: LINES.reduce((a, l) => a + (l.stops.some((s) => s[0] === k) ? 1 : 0), 0) }))
      .filter((x) => x.n.startsWith(t) || x.n.includes(` ${t}`) || t.split(' ').every((w) => x.n.includes(w)))
      .sort((a, b) => +b.n.startsWith(t) - +a.n.startsWith(t) || b.i - a.i).slice(0, 10).map((x) => match(x.k))
  },
  async nearby(at) {
    const [lat, lon] = at.split(',').map(Number)
    return nearestKey(lat, lon).slice(0, 6).map((x) => match(x.k))
  },
  async plan(q): Promise<MPlan> {
    await sleep(120)
    const now = Date.now()
    const from = key(q.from)
    const to = key(q.to)
    const over = q.via && key(q.via)
    const via = over === from || over === to ? undefined : over
    if (!from || !to || from === to) return { itineraries: [], direct: [] }
    const f: Filter = { modes: q.modes ? new Set(q.modes.split(',')) : undefined, max: q.maxTransfers ?? 6, buffer: q.minTransfer ?? 0, nores: q.noReservation, bike: q.bike }
    const wanted = Date.parse(q.time ?? iso(now))
    const back = q.cursor?.startsWith('EARLIER')
    const mark = q.cursor ? Number(q.cursor.split('|')[1]) : wanted
    const backwards = back || (q.arrive && !q.cursor)
    let t = backwards ? mark - 14 * 60 * MIN : mark
    const out: MItinerary[] = []
    const seen = new Set<string>()
    if (q.wheelchair) f.buffer += 5
    const passes = (p: Piece[]) => p.some((x) => !('walk' in x) && x.r.stops.slice(x.a, x.b + 1).some((s) => s.k === via))
    for (let i = 0; i < 90 && (backwards || out.length < 6); i++) {
      let path = earliest(from, to, t, f, now)
      if (via && !(path && passes(path))) {
        // Nicht ohnehin auf dem Weg: erst zum Zwischenhalt, dann weiter
        path = earliest(from, via, t, f, now)
        const rest = path && earliest(via, to, Date.parse(itinerary(path, now).endTime) + (5 + f.buffer) * MIN, f, now)
        path = rest && [...path!, ...rest]
        if (path && path.filter((x) => !('walk' in x)).length - 1 > f.max) path = undefined
      }
      if (!path) break
      const it = itinerary(path, now)
      const first = Date.parse(it.legs.find((l) => l.tripId)!.startTime)
      if (back ? first >= mark : q.arrive && !q.cursor && Date.parse(it.endTime) > mark) break
      // Eine spätere Abfahrt mit gleicher Ankunft ist besser
      const twin = out.findIndex((o) => o.endTime === it.endTime)
      if (twin >= 0) out.splice(twin, 1)
      if (!seen.has(it.id!)) {
        seen.add(it.id!)
        out.push(it)
      }
      t = Math.max(first, t) + MIN
    }
    const list = backwards ? out.slice(-6) : out.slice(0, 6)
    const start = list[0] ? Date.parse(list[0].startTime) : mark
    return { itineraries: list, direct: [], previousPageCursor: `EARLIER|${start}`, nextPageCursor: `LATER|${list.length ? Date.parse(list.at(-1)!.startTime) + MIN : t}` }
  },
  async refresh(id) {
    const now = Date.now()
    const path: Piece[] = []
    let t = now
    for (const p of id.split('~')) {
      const bits = p.split('.')
      if (bits[0] === 'w') {
        const l = LINKS.find(([a, b]) => (a === bits[1] && b === bits[2]) || (a === bits[2] && b === bits[1]))
        path.push({ walk: [bits[1], bits[2], l?.[2] ?? 10, l?.[3] ?? 500], at: t })
      } else {
        const r = runById(bits[0])
        if (!r) throw new UpstreamError('not_found', 'Unbekannte Fahrt')
        path.push({ r, a: +bits[1], b: +bits[2] })
        t = Date.parse(call(r, +bits[2], now).arrival!)
      }
    }
    return { ...itinerary(path, now), id }
  },
  async board(q): Promise<MBoard> {
    const now = Date.now()
    const k = (q.stop && key(q.stop)) || (q.center && key(q.center))
    if (!k) return { stopTimes: [] }
    const modes = new Set((q.modes ?? '').split(',').filter(Boolean))
    let t = q.cursor ? Number(q.cursor.split('|')[1]) : Date.parse(q.time ?? iso(now))
    const earlier = q.cursor ? q.cursor.startsWith('EARLIER') : q.direction === 'EARLIER'
    const all: { r: Run; i: number; t: number }[] = []
    for (const r of around(t)) {
      if (modes.size && !modes.has(r.line.mode)) continue
      const i = r.stops.findIndex((s) => s.k === k)
      const at = i < 0 ? undefined : q.arrive ? r.stops[i].arr : r.stops[i].dep
      if (at !== undefined) all.push({ r, i, t: at })
    }
    all.sort((a, b) => a.t - b.t || a.r.id.localeCompare(b.r.id))
    const n = q.n ?? 40
    // Verspätete Züge bleiben sichtbar, bis sie wirklich weg sind
    const visible = (x: (typeof all)[number]) => x.t >= t || (!q.cursor && x.t + (hasLive(x.r, now) ? x.r.stops[x.i].dD : 0) * MIN >= t)
    const list = earlier ? all.filter((x) => x.t <= t).slice(-n) : all.filter(visible).slice(0, n)
    if (!list.length) return { stopTimes: [], place: place(k) }
    return {
      place: place(k), previousPageCursor: `EARLIER|${(earlier ? list[0].t : Math.max(list[0].t, t)) - MIN}`, nextPageCursor: `LATER|${list.at(-1)!.t + MIN}`,
      stopTimes: list.map(({ r, i }): MStopTime => {
        const c = common(r, now)
        return { ...c, place: call(r, i, now), tripCancelled: c.cancelled, previousStops: r.stops.slice(0, i).map((s) => place(s.k)), nextStops: r.stops.slice(i + 1).map((s) => place(s.k)) }
      }),
    }
  },
  async trip(id) {
    const r = runById(id)
    if (!r) throw new UpstreamError('not_found', 'Unbekannte Fahrt')
    return itinerary([{ r, a: 0, b: r.stops.length - 1 }], Date.now())
  },
  async map(q): Promise<MSegment[]> {
    const now = Date.now()
    const t0 = Date.parse(q.start)
    const t1 = Date.parse(q.end)
    const [s, w] = q.min.split(',').map(Number)
    const [n, e] = q.max.split(',').map(Number)
    const modes = new Set(q.modes.split(','))
    const out: MSegment[] = []
    for (const r of around(t0)) {
      if (!modes.has(r.line.mode) || r.cancelled) continue
      for (let i = 1; i < r.stops.length; i++) {
        const a = call(r, i - 1, now)
        const b = call(r, i, now)
        if (Date.parse(a.departure!) > t1 || Date.parse(b.arrival!) < t0) continue
        const inside = (p: MPlace) => p.lat >= s && p.lat <= n && p.lon >= w && p.lon <= e
        if (!inside(a) && !inside(b)) continue
        out.push({
          trips: [{ tripId: r.id, displayName: r.name }], mode: r.line.mode, from: a, to: b, departure: a.departure!, arrival: b.arrival!,
          scheduledDeparture: a.scheduledDeparture!, scheduledArrival: b.scheduledArrival!, realTime: hasLive(r, now),
          polyline: encode([[a.lat, a.lon], [b.lat, b.lon]], q.precision),
        })
        break
      }
    }
    return out
  },
}
