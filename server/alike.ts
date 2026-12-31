/**
 * Bin ich im richtigen Zug? Zwei Züge können zum selben Endbahnhof fahren und Stunden auseinander ankommen:
 * In Wien Meidling fährt einer nach Salzburg über Linz, der andere über Graz und Villach.
 * Und manche Züge werden unterwegs geteilt. Beides steht im Fahrplan, wenn man die Wege vergleicht.
 */
import { plain } from '../shared/names.ts'
import type { Alike, BoardRow, Detour, Lookalike, Portion } from '../shared/types.ts'
import { type Backend, highlights, isRail, mergeTwins, RAIL, toRow } from './motis.ts'
import { remember } from './http.ts'

const FAR = /^(highspeed|longdistance|night)$/
const same = (a: string, b: string) => plain(a) === plain(b)
const ms = (t: string) => Date.parse(t)
const dep = (r: BoardRow) => ms(r.at.live ?? r.at.plan)
const reach = (r: BoardRow, to: string) => r.path?.find((p) => same(p.n, to))
/** Halte, über die nur dieser Zug fährt */
const only = (r: BoardRow, o: BoardRow) => highlights((r.path ?? []).slice(0, -1).map((p) => p.n).filter((n) => !o.path?.some((x) => same(x.n, n))))

/** Welcher spätere Zug ist trotzdem früher dort? */
export function detourOf(r: BoardRow, all: BoardRow[], to = r.path?.at(-1)?.n, least = 20): Detour | undefined {
  const mine = to ? reach(r, to) : undefined
  if (!to || !mine || r.cancelled) return undefined
  let best: { o: BoardRow; t: string } | undefined
  for (const o of all) {
    if (o === r || o.cancelled || !isRail(o.line.mode) || dep(o) < dep(r) - 120_000 || dep(o) > dep(r) + 3 * 3600_000) continue
    const there = reach(o, to)
    if (there && (!best || ms(there.t) < ms(best.t))) best = { o, t: there.t }
  }
  const longer = best ? Math.round((ms(mine.t) - ms(best.t)) / 60_000) : 0
  if (!best || longer < least) return undefined
  return { to: mine.n, longer, via: only(r, best.o), faster: { tripId: best.o.tripId, name: best.o.line.name, at: best.o.at.live ?? best.o.at.plan, tz: best.o.tz, track: best.o.track ?? best.o.planTrack, arr: best.t } }
}

/** Fährt am selben Gleis zur selben Minute noch ein Teil mit, der später anders abbiegt? */
export function portionsOf(r: BoardRow, raw: BoardRow[]): Portion[] | undefined {
  if (!r.path?.length || !isRail(r.line.mode)) return undefined
  const track = (x: BoardRow) => x.track ?? x.planTrack
  const parts: { row: BoardRow; splitAt: string }[] = []
  for (const o of raw) {
    if (!o.path?.length || o.tripId === r.tripId || Math.abs(ms(o.at.plan) - ms(r.at.plan)) > 120_000 || FAR.test(o.line.mode) !== FAR.test(r.line.mode)) continue
    const [mine, theirs] = [r.path.map((p) => plain(p.n)), o.path.map((p) => plain(p.n))]
    const number = !!r.line.number && r.line.number === o.line.number
    const coupled = !!track(r) && track(r) === track(o) && mine[0] === theirs[0] && Math.abs(ms(r.path[0].t) - ms(o.path[0].t)) <= 120_000
    if (!number && !coupled) continue
    const last = theirs.findLastIndex((n) => mine.includes(n))
    if (last < 0) continue
    const at = mine.lastIndexOf(theirs[last])
    // Endet einer der beiden Wege am gemeinsamen Halt, ist es derselbe Zug in einem kürzeren Datensatz
    // Haben beide eine eigene Nummer, sind es zwei gekuppelte Züge, und einer bleibt dort stehen (RJX 562 bis Innsbruck, RJX 162 bis Zürich)
    const ends = last === theirs.length - 1 || at === mine.length - 1
    if (ends && (number || !r.line.number || !o.line.number || (last === theirs.length - 1 && at === mine.length - 1))) continue
    parts.push({ row: o, splitAt: r.path[at].n })
  }
  if (!parts.length) return undefined
  const list: Portion[] = [{ tripId: r.tripId, line: r.line.name, to: r.path.at(-1)!.n, via: [], splitAt: parts[0].splitAt, title: r.line.title }]
  const rows = [r]
  for (const { row, splitAt } of parts.sort((a, b) => b.row.path!.length - a.row.path!.length)) {
    const to = row.path!.at(-1)!.n
    if (list.some((p) => same(p.to, to))) continue
    list.push({ tripId: row.tripId, line: row.line.name, to, via: [], splitAt, title: row.line.title })
    rows.push(row)
  }
  if (list.length < 2) return undefined
  list.forEach((p, i) => { p.via = only(rows[i], rows[i === 0 ? 1 : 0]) })
  return list
}

/** Die ÖBB-Daten enden an der Grenze. Hat ein Zugteil seine eigene Nummer, gilt das Ziel, das am Bahnsteig steht. */
function named(list: Portion[] | undefined, rows: BoardRow[], r: BoardRow): Portion[] | undefined {
  if (!list || new Set(list.map((p) => p.line)).size < list.length) return list
  return list.map((p) => { const o = rows.find((x) => x.line.name === p.line && Math.abs(ms(x.at.plan) - ms(r.at.plan)) <= 120_000); return o?.direction ? { ...p, to: o.direction } : p })
}

/** Fernzüge der nächsten Stunden. Ohne sie fehlt am großen Bahnhof oft der schnellere Zug, weil vierzig S-Bahnen davor stehen. */
export function farRows(b: Backend, center: string, time: string | undefined, lang: string): Promise<BoardRow[]> {
  const slot = Math.floor((time ? ms(time) : Date.now()) / 120_000)
  return remember(`far:${center}:${slot}`, 120, async () => {
    const r = await b.board({ center, radius: 350, time: time ?? new Date(slot * 120_000).toISOString(), direction: 'LATER', modes: 'HIGHSPEED_RAIL,LONG_DISTANCE', n: 45, stops: true, lang })
    return r.stopTimes.flatMap((s) => toRow(s, false) ?? [])
  })
}
export function markBoard(rows: BoardRow[], raw: BoardRow[], far: BoardRow[]) {
  const all = mergeTwins([...raw, ...far])
  for (const r of rows) {
    if (r.cancelled) continue
    r.portions = named(portionsOf(r, [...raw, ...far]), all, r)
    r.detour = detourOf(r, all, undefined, FAR.test(r.line.mode) ? 25 : 75)
  }
}

/** Alles, womit man am Bahnhof seinen Zug verwechseln kann */
export async function alike(b: Backend, q: { center: string; id: string; number?: string; name?: string; dep: string; to: string; lang: string }): Promise<Alike> {
  const start = new Date(ms(q.dep) - 40 * 60_000).toISOString()
  const ask = (modes: string, n: number) => b.board({ center: q.center, radius: b.demo ? undefined : 350, stop: undefined, time: start, direction: 'LATER', modes, n, stops: true, lang: q.lang }).then((r) => r.stopTimes.flatMap((s) => toRow(s, false) ?? []), () => [])
  const [near, far] = await Promise.all([ask(RAIL, 80), b.demo ? [] : ask('HIGHSPEED_RAIL,LONG_DISTANCE', 45)])
  const seen = new Set<string>()
  const raw = [...near, ...far].filter((r) => !seen.has(r.tripId) && seen.add(r.tripId))
  const out: Alike = { wrong: [], updatedAt: new Date().toISOString() }
  const me = raw.find((r) => r.tripId === q.id) ?? raw.find((r) => Math.abs(ms(r.at.plan) - ms(q.dep)) <= 120_000 && (q.number ? r.line.number === q.number : r.line.name === q.name))
  if (!me) return out
  const rows = mergeTwins(raw)
  const self = rows.find((r) => r.tripId === me.tripId || (Math.abs(ms(r.at.plan) - ms(me.at.plan)) <= 120_000 && (r.line.number ? r.line.number === me.line.number : r.line.name === me.line.name && r.direction === me.direction))) ?? me
  out.portions = named(portionsOf(me, raw), rows, me)
  out.detour = detourOf(me, rows, q.to, 15)
  const mine = reach(me, q.to) ?? reach(self, q.to)
  const track = self.track ?? self.planTrack
  const portion = new Set(out.portions?.map((p) => p.tripId))
  for (const r of rows) {
    if (r === self || r.tripId === me.tripId || portion.has(r.tripId) || r.cancelled || !isRail(r.line.mode)) continue
    const gap = (dep(r) - dep(self)) / 60_000
    const there = reach(r, q.to)
    const longer = there && mine ? Math.round((ms(there.t) - ms(mine.t)) / 60_000) : undefined
    const item = (kind: Lookalike['kind']): Lookalike => ({ kind, tripId: r.tripId, name: r.line.name, at: r.at.live ?? r.at.plan, tz: r.tz, track: r.track ?? r.planTrack, direction: r.direction, via: only(r, self), longer })
    // Gleiches Ziel angeschrieben, aber viel länger unterwegs, oder ohne Halt dort, wo man hinwill
    if (gap > -30 && gap < 45 && longer !== undefined && longer >= 25 && FAR.test(r.line.mode)) out.wrong.push(item('slow'))
    else if (gap > -30 && gap < 45 && !there && same(r.direction, self.direction) && !same(r.direction, q.to)) out.wrong.push(item('skips'))
    // Der Zug, der kurz vorher am selben Gleis steht
    else if (track && (r.track ?? r.planTrack) === track && gap < 0 && gap >= -12 && !(there && longer !== undefined && longer <= 0)) out.wrong.push(item('before'))
  }
  out.wrong = out.wrong.sort((x, y) => (y.kind === 'slow' ? 1 : 0) - (x.kind === 'slow' ? 1 : 0) || Math.abs(ms(x.at) - dep(self)) - Math.abs(ms(y.at) - dep(self))).slice(0, 4)
  return out
}
