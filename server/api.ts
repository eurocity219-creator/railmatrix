/** Eine Anfrage rein, eine Antwort raus. Läuft gleich auf Vercel, lokal und (im Demomodus) im Browser. */
import type { ApiError, Board, BoardRow, Coverage, JourneyList, MapTrains, SourceId, SourceStatus, Station } from '../shared/types.ts'
import { insight, SOURCES } from './enrich/index.ts'
import { hasKey } from './enrich/de.ts'
import { vaultCheck } from './account.ts'
import { mergeBoard } from './enrich/merge.ts'
import type { BoardUpdate } from './enrich/types.ts'
import { alike, farRows, markBoard } from './alike.ts'
import { remember, UpstreamError } from './http.ts'
import { crowdOf } from './crowd.ts'
import { ideas } from './ideas.ts'
import { liveCard } from '../shared/live.ts'
import { photo } from './photo.ts'
import { findBetter, proof } from './proof.ts'
import { reach } from './reach.ts'
import {
  type Backend, mergeTwins, modesFor, notices, RAIL, tidy, toJourney, toLine, toMapTrain, toRow, toStation, toTrip, transitous,
  BORDER,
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
  const lang = /^[a-z]{2}$/.test(q.get('lang') ?? '') ? q.get('lang')! : 'de'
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
      case 'run': {
        // Nur der Zuglauf, ohne Gründe und Wende. Reicht, um zu sehen, durch welche Länder ein Zug fährt.
        const id = q.get('id')
        if (!id) return fail(400, 'bad_request', 'Zug fehlt')
        return ok(toTrip(await backend.trip(id, lang)), 600)
      }
      case 'live': {
        // Kompakt für Widgets, Sperrbildschirm und Uhr
        const id = q.get('id')
        if (!id) return fail(400, 'bad_request', 'Zug fehlt')
        const x = await insight(backend, id, lang)
        return ok({ ...liveCard(x.trip, Date.now(), q.get('ab') ?? undefined, q.get('an') ?? undefined), reason: x.reasons.find((r) => r.kind === 'delay')?.[lang === 'de' ? 'text' : 'textEn'] }, 15)
      }
      case 'crowd': {
        const id = q.get('id')
        return id ? ok(await crowdOf(id), 30) : fail(400, 'bad_request', 'Zug fehlt')
      }
      case 'ideas': {
        const [at, to] = [q.get('at') ?? '', q.get('to') ?? '']
        if (!COORD.test(at) || (to && !COORD.test(to))) return fail(400, 'bad_request', 'Start fehlt')
        const when = Math.ceil(Date.parse(time(q.get('time')) ?? stamp()) / 900_000) * 900_000
        const wish = q.get('wish')?.trim().slice(0, 300) || undefined
        const list = (k: string) => (q.get(k) ?? '').split(',').filter((x) => /^[\w-]{1,40}$/.test(x)).slice(0, 40)
        return ok(await ideas({
          at, name: (q.get('name') ?? '').slice(0, 80), minutes: num(q.get('minutes'), 20, 720) ?? 150, time: new Date(when).toISOString(), lang, wish, tags: list('tags'), pass: q.get('pass') === '1', stay: q.get('stay') === '1',
          to: to ? { at: to, name: (q.get('toName') ?? '').slice(0, 80) } : undefined, skip: list('skip'),
        }), wish ? 0 : 900)
      }
      case 'alike': {
        const [at, id, dep, to] = ['at', 'id', 'dep', 'to'].map((k) => q.get(k) ?? '')
        if (!COORD.test(at) || !id || !time(dep) || !to) return fail(400, 'bad_request', 'Zug fehlt')
        return ok(await alike(backend, { center: at, id, dep: time(dep)!, to, number: q.get('number') ?? undefined, name: q.get('name') ?? undefined, lang }), 60)
      }
      case 'photo': {
        const title = q.get('title')?.slice(0, 120)
        return title ? ok(await photo(title, (q.get('files') ?? '').slice(0, 1200).split('|').filter(Boolean).slice(0, 8), lang), 86_400) : fail(400, 'bad_request', 'Titel fehlt')
      }
      case 'proof': {
        // Prüfbericht zu unseren eigenen Texten, siehe shared/checked.ts
        const what = q.get('what') === 'marks' ? 'marks' : 'places'
        const from = num(q.get('from'), 0, 2000) ?? 0
        if (q.get('what') === 'better') return ok(await findBetter(from, 18), 60)
        return ok(await remember(`proof2:${what}:${from}`, 21_600, () => proof(what, from, 60)), 21_600)
      }
      case 'reach': {
        const at = q.get('at') ?? ''
        if (!COORD.test(at)) return fail(400, 'bad_request', 'Bahnhof fehlt')
        // Auf die Viertelstunde gerundet teilen sich viele Anfragen dieselbe Antwort
        const when = Math.floor(Date.parse(time(q.get('time')) ?? stamp()) / 900_000) * 900_000
        return ok(await reach(at, new Date(when).toISOString(), num(q.get('minutes'), 30, 720) ?? 240), 3600)
      }
      case 'trains': return await trains(backend, q)
      case 'health': return ok({ konto: await remember('vault', 900, () => vaultCheck()) }, 600)
      case 'sources': return ok(await sources(backend), 60)
      case 'coverage': return backend.demo ? ok([], 1800) : ok(await remember('coverage', 1800, () => coverage(backend)), 1800)
      default: return fail(404, 'not_found', 'Unbekannte Adresse')
    }
  } catch (e) {
    if (e instanceof UpstreamError) return fail(e.kind === 'not_found' ? 404 : e.kind === 'timeout' ? 504 : e.kind === 'busy' ? 503 : 502, e.kind, e.message)
    if (e instanceof Error && e.message === 'Leerer Zuglauf') return fail(404, 'not_found', 'Diese Fahrt gibt es nicht')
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
  // Beim Weiterkommen zählt auch, was zu Fuß erreichbar ist. Das geht nur ab einer Koordinate.
  const spot = (id: string, at: string | null) => (q.get('rescue') === '1' ? (id.startsWith('stop:') ? id.slice(5) : COORD.test(id) ? id : at && COORD.test(at) ? at : undefined) : undefined)
  const [a, z, v] = await Promise.all([spot(from, q.get('fromAt')) ?? resolve(b, from, q.get('fromName'), lang), resolve(b, to, q.get('toName'), lang), via ? resolve(b, via, q.get('viaName'), lang) : undefined])
  const ask = (x: string, y: string) => b.plan({
    from: x, to: y, via: v, time: time(q.get('time')), arrive: q.get('arrive') === '1',
    modes: q.get('rescue') === '1' ? undefined : modesFor(q.get('modes'), 'default'), maxTransfers: num(q.get('max'), 0, 8), minTransfer: num(q.get('buffer'), 0, 60) || undefined,
    rescue: q.get('rescue') === '1', wheelchair: q.get('wheelchair') === '1', bike: q.get('bike') === '1', noReservation: q.get('nores') === '1', cursor: q.get('cursor') || undefined, lang,
  })
  const res = await ask(a, z).catch(async (e) => {
    if (!(e instanceof UpstreamError) || e.kind !== 'not_found') throw e
    const again = async (id: string, name: string | null) => (COORD.test(id) || !name ? id : (await findStop(b, name, undefined, lang)) ?? id)
    const [x, y] = await Promise.all([again(a, q.get('fromName')), again(z, q.get('toName'))])
    if (x === a && y === z) throw e
    return ask(x, y)
  })
  const at = stamp()
  const list = res.itineraries.filter((i) => i.legs.some((l) => l.tripId)).map((i, n) => ({ ...toJourney(i, n), updatedAt: at }))
  list.sort((x, y) => (x.dep.live ?? x.dep.plan).localeCompare(y.dep.live ?? y.dep.plan))
  return ok({ journeys: list, earlier: res.previousPageCursor || undefined, later: res.nextPageCursor || undefined, demo: b.demo || undefined, updatedAt: stamp() } satisfies JourneyList, 25)
}

async function journey(b: Backend, q: URLSearchParams, lang: string) {
  const id = q.get('id')
  if (!id) return fail(400, 'bad_request', 'Verbindung fehlt')
  const j = toJourney(await b.refresh(id, lang))
  return ok({ ...j, id, demo: b.demo || undefined, updatedAt: stamp() }, 20)
}

/** Zusatz- und Ersatzzüge, die nur die Landesquelle kennt. Streng geprüft, damit kein Zug doppelt dasteht. */
function addExtra(list: BoardRow[], rest: BoardUpdate[]): BoardRow[] {
  if (list.length < 2) return list
  const from = Date.parse(list[0].at.plan)
  const to = Date.parse(list.at(-1)!.at.plan)
  const extra = rest.filter((u) => {
    const at = Date.parse(u.plan)
    if (!u.number || !u.name || !u.other || at < from || at > to || !/^(ICE|IC|EC|ECE|RJ|RJX|NJ|EN|TGV|D|FLX|WB|RE|IR)\b/.test(u.name)) return false
    return !list.some((r) => r.line.number === u.number || r.line.name === u.name || (!r.line.number && Math.abs(Date.parse(r.at.plan) - at) <= 180_000))
  }).slice(0, 6).map((u): BoardRow => ({
    tripId: '', line: toLine({ mode: 'REGIONAL_RAIL', displayName: u.name, tripShortName: u.number }), direction: tidy(u.other!), at: { plan: u.plan, live: u.live, basis: u.live ? 'predicted' : 'plan' }, tz: list[0].tz,
    track: u.track ?? u.planTrack, planTrack: u.planTrack, cancelled: !!u.cancelled, stopName: list[0].stopName, live: !!u.live, reasons: u.reasons.length ? u.reasons : undefined,
  }))
  return [...list, ...extra]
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
  const modes = modesFor(q.get('modes')) ?? RAIL
  const ask = (stop: string) => b.board({
    radius: b.demo ? undefined : /BUS|TRAM/.test(modes) ? 200 : 350, stop: COORD.test(stop) ? undefined : stop, center, time: when, arrive: arrivals, direction: 'LATER',
    modes, n: num(q.get('n'), 5, 80) ?? 40, cursor: q.get('cursor') || undefined, stops: true, lang,
  })
  const res = await ask(id).catch(async (e) => {
    const name = q.get('name')
    if (!(e instanceof UpstreamError) || e.kind !== 'not_found' || !name) throw e
    const found = await findStop(b, name, center, lang)
    if (!found || found === id) throw e
    return ask(found)
  })
  /** Die Basisquelle lässt Züge nach der Planzeit fallen, wenn sie deren Verspätung nicht kennt. Die Landesquelle kennt sie. */
  const addLate = async (list: BoardRow[], rest: BoardUpdate[], src: SourceId) => {
    const late = rest.filter((u) => u.live && !u.cancelled && Date.parse(u.plan) < now && Date.parse(u.live) > now)
    if (!late.length) return list
    const first = Math.min(...late.map((u) => Date.parse(u.plan)))
    const more = await b.board({ stop: COORD.test(id) ? undefined : id, center, time: new Date(first - 60_000).toISOString(), arrive: arrivals, direction: 'LATER', modes, radius: 350, n: 40, stops: true, lang }).catch(() => undefined)
    const known = new Set(list.map((r) => r.tripId))
    const old = mergeTwins((more?.stopTimes ?? []).flatMap((s) => toRow(s, arrivals) ?? [])).filter((r) => !known.has(r.tripId) && Date.parse(r.at.plan) < now)
    mergeBoard(old, late, src)
    return mergeTwins([...list, ...old.filter((r) => r.at.live && Date.parse(r.at.live) > now)])
  }
  const place = res.place
  const rows = res.stopTimes.flatMap((s) => toRow(s, arrivals) ?? [])
  let unique = mergeTwins(rows)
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
          const { rest, agree, differ } = mergeBoard(unique, f.updates, f.report.id)
          if (agree + differ) out.checks = { agree, differ }
          if (!when) unique = await addLate(unique, rest, f.report.id)
          unique = addExtra(unique, rest)
          out.sources.push(f.report)
          if (f.notices) out.notices.push(...f.notices)
        }
      } catch (e) {
        out.sources.push({ id: srcId, state: 'error', checkedAt: stamp(), detail: e instanceof UpstreamError ? e.message : undefined })
      }
    }
  }
  if (!arrivals && center) {
    const far = b.demo || !unique.some((r) => /^(highspeed|longdistance|night)$/.test(r.line.mode)) ? [] : await Promise.race([farRows(b, center, when, lang).catch(() => []), new Promise<BoardRow[]>((go) => setTimeout(() => go([]), 3500).unref?.())])
    markBoard(unique, rows, far)
  }
  for (const r of unique) delete r.path
  if (!b.demo) await throughTrains(b, unique, arrivals, lang)
  if (!when && !q.get('cursor') && !b.demo) unique = unique.filter((r) => Date.parse(r.at.live ?? r.at.plan) > now - 90_000)
  out.rows = unique.sort((x, y) => (x.at.live ?? x.at.plan).localeCompare(y.at.live ?? y.at.plan))
  out.sources.unshift({ id: b.demo ? 'demo' : 'transitous', state: 'ok', checkedAt: stamp() })
  return ok(out, 20)
}

/** Endet ein Fernzug laut Datensatz an der Grenze, sagt sein ganzer Lauf, wohin er wirklich fährt. */
async function throughTrains(b: Backend, rows: BoardRow[], arrivals: boolean, lang: string) {
  const edge = rows.filter((r) => !r.cancelled && /^(highspeed|longdistance|night)$/.test(r.line.mode) && BORDER.test(r.direction)).slice(0, 6)
  const slow = new Promise<void>((go) => setTimeout(go, 3500).unref?.())
  await Promise.race([slow, Promise.all(edge.map(async (r) => {
    const end = await remember(`end:${arrivals}:${r.tripId}`, 6 * 3600, async () => {
      const t = toTrip(await b.trip(r.tripId, lang))
      return (arrivals ? t.origin : t.destination)?.name ?? ''
    }).catch(() => '')
    if (end) r.direction = end
  }))])
}

/** Je Land ein großer Bahnhof. Daran messen wir, wie viel Echtzeit es dort wirklich gibt. */
const HUBS: [country: string, name: string, at: string][] = [
  ['AT', 'Wien Hbf', '48.1851,16.3778'], ['BE', 'Bruxelles-Midi', '50.8357,4.3363'], ['BG', 'Sofia', '42.7120,23.3210'], ['CH', 'Zürich HB', '47.3782,8.5402'], ['CZ', 'Praha hl.n.', '50.0830,14.4354'],
  ['DE', 'Frankfurt (Main) Hbf', '50.1070,8.6638'], ['DK', 'København H', '55.6727,12.5646'], ['EE', 'Tallinn', '59.4402,24.7369'], ['ES', 'Madrid-Puerta de Atocha', '40.4066,-3.6892'], ['FI', 'Tampere', '61.4982,23.7735'],
  ['FR', 'Paris Gare de Lyon', '48.8443,2.3735'], ['GB', 'London Euston', '51.5282,-0.1337'], ['GR', 'Athens', '37.9922,23.7206'], ['HR', 'Zagreb Glavni kolodvor', '45.8046,15.9788'], ['HU', 'Budapest-Keleti', '47.5002,19.0839'],
  ['IE', 'Dublin Connolly', '53.3515,-6.2500'], ['IT', 'Roma Termini', '41.9009,12.5021'], ['LT', 'Vilnius', '54.6702,25.2846'], ['LU', 'Luxembourg', '49.5999,6.1341'], ['LV', 'Rīga', '56.9465,24.1206'],
  ['NL', 'Utrecht Centraal', '52.0894,5.1101'], ['NO', 'Oslo S', '59.9111,10.7528'], ['PL', 'Warszawa Centralna', '52.2288,21.0032'], ['PT', 'Lisboa Oriente', '38.7678,-9.0990'], ['RO', 'București Nord', '44.4466,26.0733'],
  ['RS', 'Novi Sad', '45.2656,19.8296'], ['SE', 'Stockholm C', '59.3301,18.0581'], ['SI', 'Ljubljana', '46.0580,14.5118'], ['SK', 'Bratislava hl.st.', '48.1588,17.1067'], ['TR', 'İstanbul Söğütlüçeşme', '40.9917,29.0370'],
]
async function coverage(b: Backend): Promise<Coverage[]> {
  const now = Date.now()
  const work = [...HUBS]
  const out: Coverage[] = []
  const one = async ([country, name, at]: (typeof HUBS)[number]) => {
    const q = new URLSearchParams({ station: `stop:${at}`, name, n: '40' })
    try {
      const r = (await board(b, q, 'de')).body as Board
      const soon = r.rows.filter((x) => Date.parse(x.at.plan) - now < 3 * 3600_000)
      const part = soon.length >= 3 ? soon : []
      out.push({
        country, station: name, trains: r.rows.length, soon: soon.length, live: soon.filter((x) => x.live).length,
        operators: [...new Set(r.rows.map((x) => x.line.operator).filter((x): x is string => !!x))].slice(0, 5), sources: r.sources.filter((x) => x.state === 'ok').map((x) => x.id), checked: part.length > 0,
      })
    } catch {
      out.push({ country, station: name, trains: 0, soon: 0, live: 0, operators: [], sources: [], checked: false })
    }
  }
  // Höchstens fünf gleichzeitig, damit niemand überrannt wird
  await Promise.all(Array.from({ length: 5 }, async () => {
    for (let next = work.shift(); next; next = work.shift()) await one(next)
  }))
  return out.sort((x, y) => x.country.localeCompare(y.country))
}

async function trains(b: Backend, q: URLSearchParams) {
  const box = (q.get('box') ?? '').split(',').map(Number)
  if (box.length !== 4 || box.some((n) => !Number.isFinite(n))) return fail(400, 'bad_request', 'Ausschnitt fehlt')
  const zoom = Math.round(num(q.get('zoom'), 3, 12) ?? 6)
  // Ausschnitt auf ein Raster legen, damit viele Geräte dieselbe Antwort teilen
  const grid = zoom <= 5 ? 2 : zoom <= 6 ? 1 : zoom <= 8 ? 0.5 : 0.25
  const w = Math.max(-25, Math.floor(box[0] / grid) * grid)
  const s = Math.max(34, Math.floor(box[1] / grid) * grid)
  const e = Math.min(45, Math.ceil(box[2] / grid) * grid)
  const n = Math.min(72, Math.ceil(box[3] / grid) * grid)
  // Mehr als ein sehr großer Bildschirm zeigt niemand auf einmal
  const span = (360 / 2 ** zoom) * 14
  if (w >= e || s >= n || e - w > span || n - s > span) return fail(400, 'bad_request', 'Ausschnitt zu groß')
  const start = new Date(Math.floor(Date.now() / 60_000) * 60_000)
  const end = new Date(start.getTime() + 2 * 60_000)
  const modes = zoom >= 9 ? RAIL : zoom >= 7 ? 'HIGHSPEED_RAIL,LONG_DISTANCE,NIGHT_RAIL,REGIONAL_FAST_RAIL' : 'HIGHSPEED_RAIL,LONG_DISTANCE,NIGHT_RAIL'
  const precision = zoom >= 8 ? 4 : 3
  const list = await b.map({ min: `${s},${w}`, max: `${n},${e}`, zoom, start: start.toISOString(), end: end.toISOString(), modes, precision })
  const seen = new Set<string>()
  const out = list.flatMap((x) => toMapTrain(x, precision, zoom) ?? []).sort((x, y) => +y.live - +x.live).filter((t) => {
    // Grenzzüge stehen in mehreren Datensätzen
    const end = t.path.at(-1) ?? [0, 0]
    const twin = /\d/.test(t.name) ? `${t.name}|${t.arr.slice(0, 16)}|${end[0].toFixed(1)},${end[1].toFixed(1)}` : t.id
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
  ie: { name: 'Irish Rail', area: 'IE', gives: ['realtime'], keyless: true, url: 'https://api.irishrail.ie/realtime/' },
  se: { name: 'Trafikverket', area: 'SE', gives: ['realtime', 'reasons', 'tracks'], keyless: false, url: 'https://data.trafikverket.se/' },
  gb: { name: 'National Rail Darwin', area: 'GB', gives: ['realtime', 'reasons', 'tracks'], keyless: false, url: 'https://raildata.org.uk/' },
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
      return { ...base, state: 'error', ms: Date.now() - t, detail: e instanceof UpstreamError ? e.message : undefined }
    }
  }
  if (b.demo) return Object.keys(ABOUT).map((id) => ({ id: id as SourceStatus['id'], ...ABOUT[id], state: 'off', detail: 'demo' }))
  return Promise.all([
    probe('transitous', () => b.geocode('Wien')),
    ...SOURCES.map((s) => probe(s.id === 'dbf' && hasKey() ? 'db' : s.id, s.ping && (() => s.ping!()), s.enabled())),
    ...(hasKey() ? [] : [probe('db', undefined, false)]),
  ])
}
