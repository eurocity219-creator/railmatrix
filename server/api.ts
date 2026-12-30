/** Eine Anfrage rein, eine Antwort raus. Läuft gleich auf Vercel, lokal und (im Demomodus) im Browser. */
import type { ApiError, Board, JourneyList, MapTrains, SourceStatus, Station } from '../shared/types.ts'
import { insight, SOURCES } from './enrich/index.ts'
import { hasKey } from './enrich/de.ts'
import { mergeBoard } from './enrich/merge.ts'
import { UpstreamError } from './http.ts'
import {
  type Backend, mergeTwins, modesFor, notices, RAIL, tidy, toJourney, toMapTrain, toRow, toStation, transitous,
} from './motis.ts'

export interface ApiResult { status: number; body: unknown; /** Sekunden im gemeinsamen Zwischenspeicher */ cache: number }

const ok = (body: unknown, cache: number): ApiResult => ({ status: 200, body, cache })
const fail = (status: number, error: ApiError['error'], message: string): ApiResult => ({ status, body: { error, message } satisfies ApiError, cache: 0 })
const stamp = () => new Date().toISOString()
const COORD = /^-?\d{1,2}(\.\d+)?,-?\d{1,3}(\.\d+)?$/
/**
 * Kennungen gehören zu einzelnen Datensätzen und wechseln mit dem Fahrplanjahr. Name und Lage bleiben.
 * "stop:48.1851,16.3778" oder eine veraltete Kennung wird darüber neu aufgelöst.
 */
async function findStop(b: Backend, name: string, at: string | undefined, lang: string): Promise<string | undefined> {
  const list = (await b.geocode(name, at, lang)).filter((m) => m.type === 'STOP')
  const [lat, lon] = at?.split(',').map(Number) ?? []
  const km = (m: { lat: number; lon: number }) => (at ? Math.hypot((m.lat - lat) * 111, (m.lon - lon) * 111 * Math.cos((lat * Math.PI) / 180)) : 0)
  const near = list.filter((m) => km(m) < 1.5)
  // Der Datensatz des jeweiligen Landes kennt seinen Bahnhof am besten
  const home = (m: { id: string; country?: string }) => (m.country && m.id.startsWith(`${m.country.toLowerCase()}-`) ? 0 : 1)
  return (near.filter((m) => tidy(m.name) === tidy(name)).sort((x, y) => home(x) - home(y))[0] ?? near.sort((x, y) => km(x) - km(y))[0] ?? (at ? undefined : list[0]))?.id
}
async function resolve(b: Backend, id: string, name: string | null, lang: string): Promise<string> {
  if (!id.startsWith('stop:')) return id
  const at = id.slice(5)
  return (name && (await findStop(b, name, at, lang).catch(() => undefined))) || at
}

const num = (s: string | null, min: number, max: number) => {
  const n = s === null || s === '' ? NaN : Number(s)
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : undefined
}
const time = (s: string | null) => (s && !Number.isNaN(Date.parse(s)) ? new Date(s).toISOString() : undefined)

export async function handle(url: URL, demo: () => Promise<Backend>): Promise<ApiResult> {
  const q = url.searchParams
  const path = url.pathname.replace(/^.*\/api\//, '').replace(/\/$/, '')
  const lang = q.get('lang') === 'en' ? 'en' : 'de'
  try {
    const backend = q.get('demo') === '1' ? await demo() : transitous
    switch (path) {
      case 'stations': return await stations(backend, q, lang)
      case 'near': return await near(backend, q, lang)
      case 'journeys': return await journeys(backend, q, lang)
      case 'journey': return await journey(backend, q, lang)
      case 'board': return await board(backend, q, lang)
      case 'trip': {
        const id = q.get('id')
        if (!id) return fail(400, 'bad_request', 'Zug fehlt')
        return ok(await insight(backend, id, lang), 15)
      }
      case 'trains': return await trains(backend, q)
      case 'sources': return ok(await sources(backend), 60)
      default: return fail(404, 'not_found', 'Unbekannte Adresse')
    }
  } catch (e) {
    if (e instanceof UpstreamError) return fail(e.kind === 'not_found' ? 404 : e.kind === 'timeout' ? 504 : e.kind === 'busy' ? 503 : 502, e.kind, e.message)
    console.error('[api]', path, e)
    return fail(500, 'upstream', 'Unerwartete Antwort der Quelle')
  }
}

async function stations(b: Backend, q: URLSearchParams, lang: string) {
  const text = q.get('q')?.trim().slice(0, 100) ?? ''
  if (text.length < 2) return ok([], 60)
  const nearTo = q.get('near')
  const found = (await b.geocode(text, nearTo && COORD.test(nearTo) ? nearTo : undefined, lang)).map(toStation)
  const stops: Station[] = []
  // Dieselbe Station kommt aus mehreren Datensätzen, einmal reicht
  for (const s of found) if (!stops.some((o) => o.name === s.name && Math.abs(o.lat - s.lat) < 0.01 && Math.abs(o.lon - s.lon) < 0.015)) stops.push(s)
  const only = q.get('type') === 'stop' ? stops.filter((s) => s.kind === 'stop') : stops
  return ok(rank(only, text).slice(0, 10), 3600)
}
/** Bahnhöfe vor Bushaltestellen, wenn der Name gleich gut passt. */
function rank(list: Station[], text: string): Station[] {
  const t = text.toLowerCase()
  const score = (s: Station, i: number) => {
    const rail = s.modes?.some((m) => m === 'highspeed' || m === 'longdistance' || m === 'night') ? 3 : s.modes?.some((m) => m === 'regional' || m === 'regionalfast' || m === 'suburban') ? 2 : s.modes ? 0 : /\b(hbf|hauptbahnhof|bahnhof|bf|hb|gare|stazione|centraal|centrale)\b/i.test(s.name) ? 1.5 : 0
    return i - rail * 1.6 - (s.name.toLowerCase().startsWith(t) ? 1 : 0) + (s.kind === 'stop' ? 0 : 2)
  }
  return list.map((s, i) => ({ s, k: score(s, i) })).sort((a, b) => a.k - b.k).map((x) => x.s)
}

async function near(b: Backend, q: URLSearchParams, lang: string) {
  const at = q.get('at') ?? ''
  if (!COORD.test(at)) return fail(400, 'bad_request', 'Standort fehlt')
  const list = (await b.nearby(at, lang)).map(toStation).filter((s) => s.kind === 'stop')
  const seen = new Set<string>()
  return ok(list.filter((s) => !seen.has(s.name) && seen.add(s.name)).slice(0, 8), 600)
}

async function journeys(b: Backend, q: URLSearchParams, lang: string) {
  const from = q.get('from')
  const to = q.get('to')
  if (!from || !to) return fail(400, 'bad_request', 'Start oder Ziel fehlt')
  const via = q.get('via')
  const [a, z, v] = await Promise.all([resolve(b, from, q.get('fromName'), lang), resolve(b, to, q.get('toName'), lang), via ? resolve(b, via, q.get('viaName'), lang) : undefined])
  const ask = (x: string, y: string) => b.plan({
    from: x, to: y, via: v, time: time(q.get('time')), arrive: q.get('arrive') === '1',
    modes: modesFor(q.get('modes'), 'default'), maxTransfers: num(q.get('max'), 0, 8), minTransfer: num(q.get('buffer'), 0, 60) || undefined,
    wheelchair: q.get('wheelchair') === '1', bike: q.get('bike') === '1', noReservation: q.get('nores') === '1', cursor: q.get('cursor') || undefined, lang,
  })
  const res = await ask(a, z).catch(async (e) => {
    if (!(e instanceof UpstreamError) || e.kind !== 'not_found') throw e
    const again = async (id: string, name: string | null) => (COORD.test(id) || !name ? id : (await findStop(b, name, undefined, lang)) ?? id)
    const [x, y] = await Promise.all([again(a, q.get('fromName')), again(z, q.get('toName'))])
    if (x === a && y === z) throw e
    return ask(x, y)
  })
  const list = res.itineraries.filter((i) => i.legs.some((l) => l.tripId)).map(toJourney)
  list.sort((x, y) => (x.dep.live ?? x.dep.plan).localeCompare(y.dep.live ?? y.dep.plan))
  return ok({ journeys: list, earlier: res.previousPageCursor || undefined, later: res.nextPageCursor || undefined, demo: b.demo || undefined, updatedAt: stamp() } satisfies JourneyList, 25)
}

async function journey(b: Backend, q: URLSearchParams, lang: string) {
  const id = q.get('id')
  if (!id) return fail(400, 'bad_request', 'Verbindung fehlt')
  const j = toJourney(await b.refresh(id, lang))
  return ok({ ...j, id, demo: b.demo || undefined, updatedAt: stamp() }, 20)
}

async function board(b: Backend, q: URLSearchParams, lang: string) {
  const asked = q.get('station')
  if (!asked) return fail(400, 'bad_request', 'Bahnhof fehlt')
  const id = await resolve(b, asked, q.get('name'), lang)
  const arrivals = q.get('arrivals') === '1'
  const at = q.get('at') ?? (asked.startsWith('stop:') ? asked.slice(5) : null)
  const center = at && COORD.test(at) ? at : COORD.test(id) ? id : undefined
  const now = Date.now()
  const when = time(q.get('time'))
  const ask = (stop: string) => b.board({
    stop: COORD.test(stop) ? undefined : stop, center, time: when, arrive: arrivals, direction: 'LATER',
    modes: modesFor(q.get('modes')) ?? RAIL, n: num(q.get('n'), 5, 80) ?? 40, cursor: q.get('cursor') || undefined, stops: true, lang,
  })
  const res = await ask(id).catch(async (e) => {
    const name = q.get('name')
    if (!(e instanceof UpstreamError) || e.kind !== 'not_found' || !name) throw e
    const found = await findStop(b, name, center, lang)
    if (!found || found === id) throw e
    return ask(found)
  })
  const place = res.place
  const rows = res.stopTimes.flatMap((s) => toRow(s, arrivals) ?? [])
  const unique = mergeTwins(rows)
  const [lat, lon] = center?.split(',').map(Number) ?? [place?.lat ?? res.stopTimes[0]?.place.lat ?? 0, place?.lon ?? res.stopTimes[0]?.place.lon ?? 0]
  const station: Station = toStation({ type: 'STOP', id, name: q.get('name') || (place?.name && place.name !== 'center' ? place.name : res.stopTimes[0]?.place.name) || '', lat, lon, score: 0 })
  const out: Board = {
    station, arrivals, rows: unique, earlier: res.previousPageCursor || undefined, later: res.nextPageCursor || undefined, sources: [],
    notices: notices(res.stopTimes.slice(0, 20).map((s) => s.place.alerts), new Date(now).toISOString(), new Date(now + 6 * 3600_000).toISOString()).slice(0, 4),
    demo: b.demo || undefined, updatedAt: stamp(),
  }
  if (!b.demo && !q.get('cursor')) {
    const src = SOURCES.find((s) => s.board && s.enabled() && station.country && s.countries.includes(station.country))
    if (src) {
      const srcId = src.id === 'dbf' && hasKey() ? 'db' : src.id
      try {
        const f = await src.board!(station, unique, arrivals, now)
        if (f) {
          mergeBoard(unique, f.updates, f.report.id)
          out.sources.push(f.report)
          if (f.notices) out.notices.push(...f.notices)
        }
      } catch (e) {
        out.sources.push({ id: srcId, state: 'error', checkedAt: stamp(), detail: e instanceof Error ? e.message : undefined })
      }
    }
  }
  out.sources.unshift({ id: b.demo ? 'demo' : 'transitous', state: 'ok', checkedAt: stamp() })
  return ok(out, 20)
}

async function trains(b: Backend, q: URLSearchParams) {
  const box = (q.get('box') ?? '').split(',').map(Number)
  if (box.length !== 4 || box.some((n) => !Number.isFinite(n))) return fail(400, 'bad_request', 'Ausschnitt fehlt')
  const [w, s, e, n] = box
  const zoom = num(q.get('zoom'), 3, 12) ?? 6
  const start = new Date(Math.floor(Date.now() / 60_000) * 60_000)
  const end = new Date(start.getTime() + 2 * 60_000)
  const modes = zoom >= 9 ? RAIL : zoom >= 7 ? 'HIGHSPEED_RAIL,LONG_DISTANCE,NIGHT_RAIL,REGIONAL_FAST_RAIL' : 'HIGHSPEED_RAIL,LONG_DISTANCE,NIGHT_RAIL'
  const precision = zoom >= 8 ? 4 : 3
  const list = await b.map({ min: `${s},${w}`, max: `${n},${e}`, zoom, start: start.toISOString(), end: end.toISOString(), modes, precision })
  const seen = new Set<string>()
  const out = list.flatMap((x) => toMapTrain(x, precision, zoom) ?? []).sort((x, y) => +y.live - +x.live).filter((t) => {
    // Grenzzüge stehen in mehreren Datensätzen
    const twin = /\d/.test(t.name) ? `${t.name}|${t.arr.slice(0, 15)}` : t.id
    return !seen.has(t.id) && !seen.has(twin) && seen.add(t.id) && seen.add(twin)
  })
  return ok({ trains: out.slice(0, 1500), demo: b.demo || undefined, updatedAt: stamp() } satisfies MapTrains, 45)
}

const ABOUT: Record<string, Pick<SourceStatus, 'name' | 'area' | 'gives' | 'keyless' | 'url'>> = {
  transitous: { name: 'Transitous', area: 'EU', gives: ['routes', 'timetable', 'realtime', 'notices'], keyless: true, url: 'https://transitous.org/sources/' },
  dbf: { name: 'DBF (DB IRIS)', area: 'DE', gives: ['realtime', 'reasons', 'tracks'], keyless: true, url: 'https://dbf.finalrewind.org/' },
  db: { name: 'DB Timetables', area: 'DE', gives: ['realtime', 'reasons', 'tracks'], keyless: false, url: 'https://developers.deutschebahn.com/' },
  ch: { name: 'transport.opendata.ch', area: 'CH', gives: ['realtime', 'tracks', 'load', 'formation'], keyless: true, url: 'https://transport.opendata.ch/' },
  at: { name: 'VAO Start', area: 'AT', gives: ['realtime', 'tracks'], keyless: false, url: 'https://verkehrsauskunft.at/start' },
  be: { name: 'iRail', area: 'BE', gives: ['realtime', 'tracks', 'notices', 'vehicles'], keyless: true, url: 'https://docs.irail.be/' },
  fi: { name: 'Digitraffic', area: 'FI', gives: ['realtime', 'reasons', 'tracks', 'vehicles'], keyless: true, url: 'https://www.digitraffic.fi/en/railway-traffic/' },
  no: { name: 'Entur', area: 'NO', gives: ['realtime', 'reasons', 'tracks'], keyless: true, url: 'https://developer.entur.org/' },
}
async function sources(b: Backend): Promise<SourceStatus[]> {
  const probe = async (id: string, run?: () => Promise<unknown>, on = true): Promise<SourceStatus> => {
    const base = { id: id as SourceStatus['id'], ...ABOUT[id] }
    if (!on) return { ...base, state: 'off' }
    const t = Date.now()
    try {
      await run?.()
      return { ...base, state: 'ok', ms: Date.now() - t }
    } catch (e) {
      return { ...base, state: 'error', ms: Date.now() - t, detail: e instanceof Error ? e.message : undefined }
    }
  }
  if (b.demo) return Object.keys(ABOUT).map((id) => ({ id: id as SourceStatus['id'], ...ABOUT[id], state: 'off', detail: 'demo' }))
  return Promise.all([
    probe('transitous', () => b.geocode('Wien')),
    ...SOURCES.map((s) => probe(s.id === 'dbf' && hasKey() ? 'db' : s.id, s.ping && (() => s.ping!()), s.enabled())),
    ...(hasKey() ? [] : [probe('db', undefined, false)]),
  ])
}
