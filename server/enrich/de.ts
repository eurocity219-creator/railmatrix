/**
 * Deutschland. Mit Schlüssel über die offizielle Timetables-Schnittstelle der DB,
 * sonst über den freien Dienst dbf.finalrewind.org (höchstens 10 Abrufe je Minute, ein Bahnhof je Minute).
 */
import type { Call, Reason, SourceId } from '../../shared/types.ts'
import stations from '../data/de-stations.json' with { type: 'json' }
import { load, query } from '../http.ts'
import { DB_DELAY, DB_QUALITY } from '../reasons.ts'
import { iso, localDate, localTime, localToUtc } from '../time.ts'
import { type BoardUpdate, digits, plain, report, sameStop, type Source } from './types.ts'

const TZ = 'Europe/Berlin'
const HOUR = 3600_000
type Row = [eva: number, name: string, lat: number, lon: number]

export function evaFor(p: { name: string; lat: number; lon: number }): { eva: number; name: string } | undefined {
  let best: { eva: number; name: string } | undefined
  let bestScore = 1.2
  const want = plain(p.name)
  for (const [eva, name, lat, lon] of stations as Row[]) {
    const dLat = (lat - p.lat) * 111.2
    const dLon = (lon - p.lon) * 111.2 * Math.cos((p.lat * Math.PI) / 180)
    const km = Math.hypot(dLat, dLon)
    if (km > 1.2) continue
    const has = plain(name)
    const score = km + (has === want ? 0 : has.startsWith(want) || want.startsWith(has) ? 0.25 : 0.7) + (/\(|Gl\./.test(name) ? 0.15 : 0)
    if (score < bestScore) {
      bestScore = score
      best = { eva, name }
    }
  }
  return best
}

export const hasKey = () => !!(process.env.DB_CLIENT_ID && process.env.DB_API_KEY)
const srcId = (): SourceId => (hasKey() ? 'db' : 'dbf')

/* ---------- dbf.finalrewind.org ---------- */

interface DbfMessage { timestamp?: string; text: string }
export interface DbfRow {
  train: string; trainNumber?: string; destination?: string; platform?: string; scheduledPlatform?: string
  scheduledArrival?: string; scheduledDeparture?: string; delayArrival?: number | null; delayDeparture?: number | null
  isCancelled?: boolean | number; missingRealtime?: boolean
  route?: { name: string; isCancelled?: boolean | number; isAdditional?: boolean | number }[]
  messages?: { delay?: DbfMessage[]; qos?: DbfMessage[] }
}

const dictionary = new Map([...Object.values(DB_DELAY), ...Object.values(DB_QUALITY)].map(([d, e]) => [d.toLowerCase(), e]))
const english = (t: string) => dictionary.get(t.toLowerCase())

/** "14:05" auf das Datum legen, das der Bezugszeit am nächsten liegt. */
export function nearest(hhmm: string, near: number, tz: string): number {
  const [h, m] = hhmm.split(':').map(Number)
  let best = 0
  let gap = Infinity
  for (const off of [-24, 0, 24]) {
    const [y, mo, d] = localDate(near + off * HOUR, tz).split('-').map(Number)
    const t = localToUtc(y, mo, d, h, m, tz)
    if (Math.abs(t - near) < gap) {
      gap = Math.abs(t - near)
      best = t
    }
  }
  return best
}

export function fromDbf(rows: DbfRow[], arrivals: boolean, near: number, here = ''): BoardUpdate[] {
  const out: BoardUpdate[] = []
  for (const r of rows) {
    const plan = arrivals ? r.scheduledArrival : r.scheduledDeparture
    if (!plan) continue
    const at = nearest(plan, near, TZ)
    const delay = arrivals ? r.delayArrival : r.delayDeparture
    const reasons: Reason[] = []
    for (const m of (r.messages?.delay ?? []).slice(0, 3)) reasons.push({ text: m.text, textEn: english(m.text), src: 'dbf', kind: 'delay' })
    for (const m of (r.messages?.qos ?? []).slice(0, 4)) if (!/^Keine Qualit/.test(m.text)) reasons.push({ text: m.text, textEn: english(m.text), src: 'dbf', kind: 'quality' })
    // Endet oder beginnt der Zug heute hier, steht das nur am Laufweg
    const route = r.route ?? []
    const self = here ? route.findIndex((x) => sameStop(x.name, here)) : -1
    const rest = self < 0 ? [] : arrivals ? route.slice(0, self) : route.slice(self + 1)
    out.push({
      number: digits(r.trainNumber), name: r.train, category: r.train.split(' ')[0],
      other: arrivals ? r.route?.[0]?.name : r.destination, plan: iso(at),
      live: r.missingRealtime || delay === null || delay === undefined ? undefined : iso(at + delay * 60000), soft: delay === 0 || undefined,
      dropped: route.filter((x) => x.isCancelled).map((x) => x.name),
      track: r.platform ?? undefined, planTrack: r.scheduledPlatform ?? undefined, cancelled: !!r.isCancelled || (rest.length > 0 && rest.every((x) => x.isCancelled)), reasons: unique(reasons),
    })
  }
  return out
}

/* ---------- DB Timetables ---------- */

interface Event { pt?: string; ct?: string; pp?: string; cp?: string; cs?: string; ppth?: string; cpth?: string; m: { t: string; c: number; ts: string }[] }
interface Stop { id: string; c?: string; n?: string; l?: string; ar?: Event; dp?: Event; m: Event['m'] }

/** Kleiner, zweckgebundener Leser für das flache XML der Timetables-Schnittstelle. */
export function parseTimetable(xml: string): Stop[] {
  const attrs = (s: string) => {
    const o: Record<string, string> = {}
    for (const [, k, a, b] of s.matchAll(/([\w-]+)=(?:"([^"]*)"|'([^']*)')/g)) o[k] = unescape(a ?? b ?? '')
    return o
  }
  const messages = (s: string) => [...s.matchAll(/<m\s([^>]*?)\/?>/g)].map(([, a]) => attrs(a)).filter((a) => a.c).map((a) => ({ t: a.t, c: Number(a.c), ts: a.ts ?? '' }))
  const event = (s: string, tag: string): Event | undefined => {
    const m = s.match(new RegExp(`<${tag}(\\s[^>]*?)?(?:/>|>([\\s\\S]*?)</${tag}>)`))
    return m ? { ...attrs(m[1] ?? ''), m: messages(m[2] ?? '') } : undefined
  }
  return [...xml.matchAll(/<s\s([^>]*)>([\s\S]*?)<\/s>/g)].map(([, head, body]) => {
    const tl = body.match(/<tl\s([^>]*)\/?>/)
    const t = tl ? attrs(tl[1]) : {}
    const ar = event(body, 'ar')
    const dp = event(body, 'dp')
    const outer = body.replace(/<(ar|dp)(\s[^>]*?)?(\/>|>[\s\S]*?<\/\1>)/g, '')
    const l = attrs(body.match(/<(?:dp|ar)\s([^>]*)/)?.[1] ?? '').l
    return { id: attrs(head).id, c: t.c, n: t.n, l, ar, dp, m: messages(outer) }
  })
}
const unescape = (s: string) =>
  s.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')

const stamp = (s: string) => localToUtc(2000 + +s.slice(0, 2), +s.slice(2, 4), +s.slice(4, 6), +s.slice(6, 8), +s.slice(8, 10), TZ)

export function fromTimetable(plan: Stop[], changes: Stop[], arrivals: boolean): BoardUpdate[] {
  const byId = new Map(changes.map((s) => [s.id, s]))
  const known = new Set(plan.map((s) => s.id))
  const out: BoardUpdate[] = []
  for (const p of [...plan, ...changes.filter((c) => !known.has(c.id) && c.n)]) {
    const c = byId.get(p.id)
    const a = arrivals ? p.ar : p.dp
    const b = arrivals ? c?.ar : c?.dp
    if (!a?.pt) continue
    const path = (b?.cpth ?? a.ppth ?? '').split('|')
    const codes = [...(b?.m ?? []), ...(c?.m ?? [])].sort((x, y) => y.ts.localeCompare(x.ts))
    const reasons: Reason[] = []
    const gone = new Set(codes.flatMap((m) => (m.t === 'q' ? REPLACES[m.c] ?? [] : [])))
    for (const m of codes) {
      if (m.t === 'q' && gone.has(m.c)) continue
      const t = m.t === 'd' ? DB_DELAY[m.c] : m.t === 'q' ? DB_QUALITY[m.c] : undefined
      if (t) reasons.push({ text: t[0], textEn: t[1], src: 'db', kind: m.t === 'd' ? 'delay' : 'quality', at: m.ts ? iso(stamp(m.ts)) : undefined })
    }
    out.push({
      number: digits(p.n), category: p.c, name: [p.c, a && p.l ? p.l : p.n].filter(Boolean).join(' '),
      other: arrivals ? path[0] : path.at(-1), plan: iso(stamp(a.pt)),
      live: b ? iso(stamp(b.ct ?? a.pt)) : undefined, soft: (b && (!b.ct || b.ct === a.pt)) || undefined, track: b?.cp ?? a.pp, planTrack: a.pp, cancelled: b?.cs === 'c', reasons: unique(reasons),
    })
  }
  return out
}
/** Manche Meldungen heben andere auf: 84 die Wagenreihung, 88 alle Mängel, 89 fehlende Reservierungen. */
const REPLACES: Record<number, number[]> = {
  62: [36], 73: [74], 74: [73], 75: [76], 76: [75], 84: [80, 82, 85], 88: [80, 82, 83, 85, 86, 87, 90, 91, 92, 93, 96, 97, 98], 89: [86, 87], 96: [97], 97: [96],
}
function unique(list: Reason[]): Reason[] {
  const seen = new Set<string>()
  return list.filter((r) => !seen.has(r.text) && seen.add(r.text)).slice(0, 5)
}

const DB_BASE = 'https://apis.deutschebahn.com/db-api-marketplace/apis/timetables/v1'
async function timetable(eva: number, from: number, hours: number, arrivals: boolean): Promise<BoardUpdate[]> {
  const headers = { 'DB-Client-Id': process.env.DB_CLIENT_ID!, 'DB-Api-Key': process.env.DB_API_KEY! }
  const slots = Array.from({ length: hours }, (_, i) => from + i * HOUR)
  const plans = slots.map((t) => {
    const day = localDate(t, TZ).slice(2).replace(/-/g, '')
    return load<string>(`${DB_BASE}/plan/${eva}/${day}/${localTime(t, TZ).slice(0, 2)}`, { ttl: 1800, headers, as: 'text' }).then(parseTimetable, () => [])
  })
  const changes = load<string>(`${DB_BASE}/fchg/${eva}`, { ttl: 30, headers, as: 'text' }).then(parseTimetable)
  return fromTimetable((await Promise.all(plans)).flat(), await changes, arrivals)
}

/** Tafel eines deutschen Bahnhofs aus der jeweils verfügbaren Quelle. */
export async function germanBoard(eva: number, around: number, arrivals: boolean, hours = 2, here = ''): Promise<BoardUpdate[]> {
  if (hasKey()) return timetable(eva, around, hours, arrivals)
  const data = await load<{ departures?: DbfRow[]; error?: string }>(
    `https://dbf.finalrewind.org/${eva}.json?${query({ version: 3, limit: 90 })}`, { ttl: 60, timeout: 8000 })
  return fromDbf(data.departures ?? [], arrivals, around, here)
}

/** Der Halt, an dem es für diesen Zug gerade spannend ist. */
export function focusCall(calls: Call[], now: number, countries: string[]): { call: Call; arrivals: boolean } | undefined {
  const at = (c: Call) => Date.parse(c.dep?.live ?? c.dep?.plan ?? c.arr?.live ?? c.arr?.plan ?? '')
  const here = calls.filter((c) => c.country && countries.includes(c.country))
  const next = here.find((c) => at(c) >= now - 60_000)
  if (next) return at(next) - now < 3 * HOUR ? { call: next, arrivals: !next.dep } : undefined
  const last = here.at(-1)
  return last && now - at(last) < 20 * 60_000 ? { call: last, arrivals: !last.dep } : undefined
}

export const germany: Source = {
  id: 'dbf',
  countries: ['DE'],
  enabled: () => true,
  async trip(trip, now) {
    const f = focusCall(trip.calls, now, ['DE'])
    if (!f) return undefined
    const st = evaFor(f.call)
    if (!st) return undefined
    const plan = (f.arrivals ? f.call.arr : f.call.dep)!.plan
    const rows = await germanBoard(st.eva, Date.parse(plan), f.arrivals, 1, st.name)
    const hit = rows.find((r) => r.plan === iso(Date.parse(plan)) && matches(r, trip.line.number, trip.line.name))
      ?? rows.find((r) => r.number && r.number === trip.line.number && Math.abs(Date.parse(r.plan) - Date.parse(plan)) < 5 * 60_000)
    if (!hit) return { report: report(srcId(), 'nomatch', { at: f.call.name }) }
    const live = hit.live && { at: hit.live, seen: false, soft: hit.soft }
    const gone = hit.dropped ?? []
    return {
      report: report(srcId(), 'ok', {
        at: f.call.name, cancelled: hit.cancelled || undefined,
        delay: hit.live && !hit.soft ? Math.round((Date.parse(hit.live) - Date.parse(hit.plan)) / 60000) : undefined,
      }),
      reasons: hit.reasons,
      updates: [{
        name: f.call.name, planDep: f.arrivals ? undefined : hit.plan, planArr: f.arrivals ? hit.plan : undefined,
        dep: f.arrivals || !live ? undefined : live, arr: f.arrivals && live ? live : undefined,
        track: hit.track, planTrack: hit.planTrack, arrCancelled: f.arrivals ? hit.cancelled : undefined, depCancelled: f.arrivals ? undefined : hit.cancelled,
      }],
      dropped: gone.length ? gone : undefined,
    }
  },
  async board(station, rows, arrivals, now) {
    const first = rows[0] ? Date.parse(rows[0].at.plan) : now
    // Beide Quellen kennen nur die nahe Zukunft
    if (Math.abs(first - now) > 3 * HOUR) return undefined
    const st = evaFor(station)
    if (!st) return undefined
    const updates = await germanBoard(st.eva, Math.max(first, now - HOUR), arrivals, 2, st.name)
    return { report: report(srcId(), 'ok', { at: st.name }), updates }
  },
  async ping() {
    await germanBoard(8000261, Date.now(), false, 1)
  },
}

/** "S1" mit Nummer 1 und "ICE 582" mit Nummer 582: Die Nummer steckt schon im Namen und beweist nichts. */
export const lineNumber = (number?: string, name?: string) => !!number && /^\D{0,8}0*(\d+)$/.exec(name ?? '')?.[1] === number && number.length < 3
export function matches(u: { number?: string; name?: string }, number?: string, name?: string): boolean {
  // Zwei bekannte Zugnummern entscheiden allein. Sonst bekäme die S1 die Daten der Gegenrichtung.
  if (u.number && number && !lineNumber(u.number, u.name) && !lineNumber(number, name)) return u.number === number
  // "S S1" und "RE RE5" meinen S1 und RE5
  const k = (s?: string) => s?.replace(/\s+/g, '').toLowerCase().replace(/^([a-z]+)\1(?=\d)/, '$1')
  return !!u.name && !!name && k(u.name) === k(name)
}
