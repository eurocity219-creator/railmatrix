/** Transitous spricht MOTIS 2. Hier wird abgefragt und ins gemeinsame Format übersetzt. */
import type {
  Basis, BoardRow, Call, Journey, Leg, Line, MapTrain, Mode, Moment, Notice, Station, Trip, TripLeg,
} from '../shared/types.ts'
import { berth, sameStop } from '../shared/names.ts'
import { countryAt, countryOf } from './country.ts'
import { lineName } from './lines.ts'
import { load, query } from './http.ts'
import { trainTitle } from './titles.ts'
import { decodePolyline, encodePolyline, simplify } from './polyline.ts'
export { simplify }

/* Auszug aus der MOTIS-Spezifikation (openapi.yaml, v6), nur was wir lesen */
interface MAlert {
  impactPeriod?: { start?: string; end?: string }[]
  cause?: string; effect?: string; causeDetail?: string; url?: string; severityLevel?: string
  headerText?: string; descriptionText?: string
}
export interface MPlace {
  name: string; stopId?: string; parentId?: string; lat: number; lon: number; tz?: string
  arrival?: string; departure?: string; scheduledArrival?: string; scheduledDeparture?: string
  track?: string; scheduledTrack?: string; cancelled?: boolean
  pickupType?: string; dropoffType?: string; alerts?: MAlert[]
  arrivalTimestampReason?: string; departureTimestampReason?: string
}
export interface MLeg {
  mode: string; from: MPlace; to: MPlace; duration: number; startTime: string; endTime: string
  realTime?: boolean; distance?: number; headsign?: string; tripFrom?: MPlace; tripTo?: MPlace
  routeColor?: string; routeTextColor?: string; agencyName?: string; agencyUrl?: string
  tripId?: string; routeShortName?: string; routeLongName?: string; tripShortName?: string; displayName?: string
  cancelled?: boolean; source?: string; intermediateStops?: MPlace[]; alerts?: MAlert[]
  interlineWithPreviousLeg?: boolean; bikesAllowed?: boolean; wheelchairAccessible?: string; reservation?: string
  legGeometry?: { points: string; precision?: number; length: number }
}
export interface MItinerary {
  id?: string; duration: number; startTime: string; endTime: string; transfers: number; legs: MLeg[]
}
export interface MStopTime {
  place: MPlace; mode: string; realTime?: boolean; headsign?: string; tripFrom?: MPlace; tripTo?: MPlace
  agencyName?: string; agencyUrl?: string; routeColor?: string; routeTextColor?: string; tripId: string
  routeShortName?: string; routeLongName?: string; tripShortName?: string; displayName?: string; cancelled?: boolean; tripCancelled?: boolean
  source?: string; previousStops?: MPlace[]; nextStops?: MPlace[]
}
export interface MMatch {
  type: string; id: string; name: string; lat: number; lon: number; country?: string; modes?: string[]
  areas?: { name: string; adminLevel: number; matched: boolean; default?: boolean }[]
  street?: string; houseNumber?: string; score: number
}
export interface MPlan { itineraries: MItinerary[]; direct: MItinerary[]; previousPageCursor?: string; nextPageCursor?: string }
export interface MBoard { stopTimes: MStopTime[]; place?: MPlace; previousPageCursor?: string; nextPageCursor?: string }
export interface MSegment {
  trips: { tripId: string; displayName?: string; routeShortName?: string }[]
  mode: string; from: MPlace; to: MPlace; departure: string; arrival: string
  scheduledDeparture: string; scheduledArrival: string; realTime?: boolean; polyline: string
}

export interface PlanQuery {
  from: string; to: string; via?: string; time?: string; arrive?: boolean; modes?: string; maxTransfers?: number
  minTransfer?: number; wheelchair?: boolean; bike?: boolean; noReservation?: boolean; cursor?: string; lang?: string; rescue?: boolean
}
export interface BoardQuery {
  stop?: string; center?: string; time?: string; arrive?: boolean; modes?: string; n?: number; cursor?: string
  direction?: 'EARLIER' | 'LATER'; stops?: boolean; lang?: string; window?: number
  /** Umkreis in Metern. Jeder Betreiber führt "seinen" Bahnhof, erst der Umkreis zeigt alle zusammen. */
  radius?: number
}

/** Alles, was die übrige App von einem MOTIS-Server braucht. Der Demomodus bietet dieselben Funktionen. */
export interface Backend {
  demo: boolean
  geocode(text: string, near?: string, lang?: string): Promise<MMatch[]>
  nearby(place: string, lang?: string): Promise<MMatch[]>
  plan(q: PlanQuery): Promise<MPlan>
  refresh(id: string, lang?: string): Promise<MItinerary>
  board(q: BoardQuery): Promise<MBoard>
  trip(id: string, lang?: string): Promise<MItinerary>
  map(q: { min: string; max: string; zoom: number; start: string; end: string; modes: string; precision: number }): Promise<MSegment[]>
}

const BASE = 'https://api.transitous.org'
const get = <T>(path: string, params: Parameters<typeof query>[0], ttl: number, timeout?: number) =>
  load<T>(`${BASE}${path}?${query(params)}`, { ttl, timeout })

export const transitous: Backend = {
  demo: false,
  geocode: (text, near, lang) =>
    get('/api/v1/geocode', { text, language: lang, place: near, placeBias: near ? 2 : undefined, numResults: 14 }, 3600, 6000),
  nearby: (place, lang) => get('/api/v1/reverse-geocode', { place, type: 'STOP', numResults: 12, language: lang }, 600, 6000),
  plan: (q) =>
    get('/api/v6/plan', {
      fromPlace: q.from, toPlace: q.to, via: q.via, time: q.time, arriveBy: q.arrive || undefined,
      transitModes: q.modes, maxTransfers: q.maxTransfers, additionalTransferTime: q.minTransfer,
      pedestrianProfile: q.wheelchair ? 'WHEELCHAIR' : undefined, requireBikeTransport: q.bike || undefined,
      noCompulsoryReservation: q.noReservation || undefined, pageCursor: q.cursor, language: q.lang,
      numItineraries: 6, joinInterlinedLegs: false, detailedTransfers: false, detailedLegs: false,
      maxPreTransitTime: q.rescue ? 3600 : undefined, maxPostTransitTime: q.rescue ? 2700 : undefined, maxMatchingDistance: q.rescue ? 500 : undefined,
    }, 25, 25_000),
  refresh: (id, lang) =>
    get('/api/v6/refresh-itinerary', { itineraryId: id, joinInterlinedLegs: false, detailedTransfers: false, language: lang }, 20, 15_000),
  board: (q) =>
    get('/api/v6/stoptimes', {
      stopId: q.stop, center: q.center, radius: q.radius ?? (q.stop ? undefined : 350), time: q.time, arriveBy: q.arrive || undefined, mode: q.modes, n: q.n ?? 40,
      direction: q.direction, pageCursor: q.cursor, fetchStops: q.stops || undefined, language: q.lang, window: q.window,
    }, 20, 12_000),
  trip: (id, lang) => get('/api/v6/trip', { tripId: id, joinInterlinedLegs: false, language: lang }, 15, 12_000),
  map: (q) =>
    get('/api/v6/map/trips', { min: q.min, max: q.max, zoom: q.zoom, startTime: q.start, endTime: q.end, modes: q.modes, precision: q.precision }, 45, 15_000),
}

/* ---------- Übersetzung ---------- */

const MODES: Record<string, Mode> = {
  HIGHSPEED_RAIL: 'highspeed', LONG_DISTANCE: 'longdistance', NIGHT_RAIL: 'night', REGIONAL_FAST_RAIL: 'regionalfast',
  REGIONAL_RAIL: 'regional', RAIL: 'regional', SUBURBAN: 'suburban', METRO: 'suburban', SUBWAY: 'subway', TRAM: 'tram',
  BUS: 'bus', COACH: 'coach', FERRY: 'ferry', FUNICULAR: 'cable', AERIAL_LIFT: 'cable', AREAL_LIFT: 'cable',
  CABLE_CAR: 'cable', AIRPLANE: 'air', WALK: 'walk', BIKE: 'walk', CAR: 'walk',
}
export const toMode = (m: string): Mode => MODES[m] ?? 'other'

/** Gruppen, die man in der Suche an- und abwählen kann. */
export const MODE_GROUPS: Record<string, string[]> = {
  fast: ['HIGHSPEED_RAIL'],
  long: ['LONG_DISTANCE', 'NIGHT_RAIL'],
  regional: ['REGIONAL_FAST_RAIL', 'REGIONAL_RAIL'],
  suburban: ['SUBURBAN'],
  local: ['SUBWAY', 'TRAM', 'BUS', 'FUNICULAR', 'AERIAL_LIFT'],
  coach: ['COACH'],
  ferry: ['FERRY'],
}
export const RAIL = 'HIGHSPEED_RAIL,LONG_DISTANCE,NIGHT_RAIL,REGIONAL_FAST_RAIL,REGIONAL_RAIL,SUBURBAN'
/** Ohne Auswahl: alles auf Schienen, Nahverkehr und Fähren, aber keine Fernbusse und Flüge. */
const DEFAULT_MODES = [...Object.entries(MODE_GROUPS).filter(([g]) => g !== 'coach').flatMap(([, m]) => m), 'OTHER'].join(',')
export function modesFor(groups?: string | null, fallback?: 'default'): string | undefined {
  if (!groups) return fallback && DEFAULT_MODES
  const picked = groups.split(',').flatMap((g) => MODE_GROUPS[g] ?? [])
  return picked.length ? picked.join(',') : undefined
}

const RAIL_MODES = new Set<Mode>(['highspeed', 'longdistance', 'night', 'regionalfast', 'regional', 'suburban'])
export const isRail = (m: Mode) => RAIL_MODES.has(m)

/** Lange Markennamen auf die Kürzel bringen, die am Bahnsteig stehen. */
const BRANDS: [RegExp, string][] = [
  [/^railjet\s?xpress/i, 'RJX'], [/^xpress(?= ?\d)/i, 'RJX'], [/^railjet/i, 'RJ'], [/^(ÖBB )?nightjet/i, 'NJ'], [/^euronight/i, 'EN'], [/^eurocity[- ]?express/i, 'ECE'], [/^eurocity/i, 'EC'],
  [/^inter-?city[- ]?express/i, 'ICE'], [/^inter-?regio/i, 'IR'], [/^inter-?city(?! ?lyn|s)/i, 'IC'], [/^frecciarossa/i, 'FR'], [/^frecciargento/i, 'FA'], [/^frecciabianca/i, 'FB'], [/^eurostar/i, 'EST'], [/^tgv inoui/i, 'TGV'],
]
const OPERATOR_TAG: [RegExp, string][] = [
  [/^SJ\b/i, 'SJ'], [/^VR\b/i, 'VR'], [/mälartåg/i, 'Mälartåg'], [/snälltåget/i, 'Snälltåget'], [/arlanda express/i, 'AEX'], [/öresundståg/i, 'ÖTÅG'], [/skånetrafiken/i, 'Skåne'], [/västtrafik/i, 'Västtrafik'], [/tågab/i, 'Tågab'], [/norrtåg/i, 'Norrtåg'],
  [/^vy\b/i, 'Vy'], [/^go-?ahead nord/i, 'GA'], [/^dsb\b/i, 'DSB'], [/iryo/i, 'iryo'], [/renfe/i, 'Renfe'], [/comboios de portugal|^cp\b/i, 'CP'], [/cfr c/i, 'CFR'], [/hellenic/i, 'HT'], [/bdž|бдж/i, 'BDŽ'], [/^hž\b/i, 'HŽ'], [/^sž\b/i, 'SŽ'],
  [/ltg/i, 'LTG'], [/elron/i, 'Elron'], [/vivi|pasažieru/i, 'Vivi'], [/iarnr|irish rail/i, 'IÉ'], [/trenitalia/i, 'TI'], [/trenord/i, 'TN'], [/eurostar/i, 'EST'], [/^sncf/i, 'SNCF'], [/^ns\b/i, 'NS'],
]
/** Manche Datensätze nennen einen Fernzug nur "Zug" oder "Regionalzug". Die Gattung weiß es besser. */
const TRUE_MODE: Record<string, Mode> = {
  ICE: 'highspeed', RJ: 'highspeed', RJX: 'highspeed', TGV: 'highspeed', EST: 'highspeed', ECE: 'highspeed', FR: 'highspeed', AVE: 'highspeed',
  IC: 'longdistance', EC: 'longdistance', WB: 'longdistance', D: 'longdistance', FLX: 'longdistance', NJ: 'night', EN: 'night',
}

export function toLine(x: Pick<MLeg, 'mode' | 'displayName' | 'routeShortName' | 'routeLongName' | 'tripShortName' | 'agencyName' | 'agencyUrl' | 'routeColor' | 'routeTextColor' | 'tripId'>): Line {
  let mode = toMode(x.mode)
  const short = x.routeShortName?.trim() ?? ''
  let own = x.tripShortName?.trim() ?? ''
  let name = (x.displayName?.trim() || short || own || '').replace(/\s+/g, ' ')
  // "RE5 (79004)": Linie und Zugnummer in einem Feld
  const pair = name.match(/^(.+?)\s*\((\d{1,6})\)$/)
  if (pair) {
    name = pair[1]
    own = own && /^\d/.test(own) ? own : pair[2]
  }
  for (const [long, code] of BRANDS) name = name.replace(long, code)
  // "IC 61124/5 Krasiński (P84)" reicht als "IC 61124", und aus "NTV" wird der Name, der am Zug steht
  if (isRail(mode)) name = name.replace(/^(\p{Lu}{2,4} \d{1,6})(\/\d+)?\s.*$/u, '$1').replace(/^(\p{Lu}{2,4} \d{1,6})\/\d+$/u, '$1').replace(/^NTV\b/, 'Italo')
  // Manche Datensätze schreiben den halben Laufweg in den Namen
  if (isRail(mode) && name.length > 18 && /-.*-/.test(name)) name = /öresundståg/i.test(x.agencyName ?? '') ? 'ÖTÅG' : name.split(/[\s:]/)[0]
  // "RJX" + "00068" ergibt "RJX 68", "RJX68" wird lesbar getrennt, Linien wie "S1" bleiben
  const bare = own.replace(/^0+(?=\d)/, '')
  if (isRail(mode) && /^\p{L}+$/u.test(name) && /^\d+$/.test(bare)) name = `${name} ${bare}`
  name = name.replace(/^(\p{Lu}{2,4})\s?0*(\d{1,6})$/u, (_, c, n) => `${c} ${n}`)
  if (isRail(mode)) name = name.replace(/^(RE|RB|REX|IRE|IR|TER|MEX|FEX)\s?(\d{1,3})$/, '$1 $2')
  // In manchen Ländern steht nur "429" im Datensatz. Mit dem Betreiber davor weiß man, wonach man am Bahnsteig sucht.
  if (isRail(mode) && mode !== 'suburban' && /^\d+$/.test(name)) {
    const tag = OPERATOR_TAG.find(([r]) => r.test(x.agencyName ?? ''))?.[1]
    if (tag) name = `${tag} ${name.replace(/^0+(?=\d)/, '')}`
  }
  if (/^(rail|train|zug)$/i.test(name) && isRail(mode)) name = [OPERATOR_TAG.find(([r]) => r.test(x.agencyName ?? ''))?.[1] ?? 'Zug', own.match(/\d{1,6}/)?.[0]?.replace(/^0+(?=\d)/, '')].filter(Boolean).join(' ')
  if (/ouigo/i.test(x.agencyName ?? '')) name = name.replace(/^TGV\b/, 'OUIGO')
  // Deutsche Daten führen die WESTbahn als "DRF 968". Am Zug und am Bahnsteig steht WB.
  if (/westbahn/i.test(x.agencyName ?? '') || /DELFI/.test(x.tripId ?? '')) name = name.replace(/^DRF(?= 9\d\d$)/, 'WB')
  const category = (name.match(/^[\p{L}]+/u)?.[0] ?? short.match(/^[\p{L}]+/u)?.[0] ?? '').slice(0, 14)
  // Betriebliche Kürzel wie "PITO68" sind keine Zugnummern
  if (isRail(mode)) mode = TRUE_MODE[category] ?? mode
  const inId = x.tripId?.match(/fi-digitraffic_(\d{1,5})_/)?.[1]
  const digits = inId ?? own.match(/^(?:\p{L}{1,3}\s?)?0*(\d{1,6})(?!\d)/u)?.[1]
  const fromName = isRail(mode) && !['suburban', 'regional', 'regionalfast'].includes(mode) ? name.match(/(\d{1,6})$/)?.[1] : isRail(mode) ? name.match(/\s(\d{4,6})$/)?.[1] : undefined
  return {
    name: name || 'Zug', category, number: digits ?? fromName, mode,
    operator: operatorName(x.agencyName), operatorUrl: x.agencyUrl || undefined,
    color: hex(x.routeColor), textColor: hex(x.routeTextColor), title: isRail(mode) ? trainTitle(x) : undefined,
  }
}
const hex = (c?: string) => (c && /^#?[0-9a-f]{6}$/i.test(c) ? `#${c.replace('#', '')}` : undefined)

function basis(live: boolean, reason?: string): Basis {
  switch (reason) {
    case 'OBSERVED': return 'observed'
    case 'PREDICTED': return 'predicted'
    case 'PROPAGATED': case 'INCONSISTENT_RT': return 'propagated'
    case 'NO_RT_DATA': return 'plan'
    default: return live ? 'predicted' : 'plan'
  }
}

function moment(plan: string | undefined, live: string | undefined, rt: boolean, reason?: string): Moment | undefined {
  const at = plan ?? live
  if (!at) return undefined
  const b = basis(rt, reason)
  return { plan: at, live: b === 'plan' ? undefined : live ?? at, basis: b }
}

export function toNotice(a: MAlert): Notice {
  return {
    title: clean(a.headerText || a.descriptionText || a.causeDetail || ''),
    text: a.headerText && a.descriptionText && clean(a.descriptionText) !== clean(a.headerText) ? clean(a.descriptionText) : undefined,
    cause: a.cause && a.cause !== 'UNKNOWN_CAUSE' ? a.cause : undefined,
    effect: a.effect && a.effect !== 'UNKNOWN_EFFECT' ? a.effect : undefined,
    url: a.url && /^https?:\/\//.test(a.url) ? a.url : undefined,
    from: a.impactPeriod?.[0]?.start, until: a.impactPeriod?.[0]?.end,
    severity: a.severityLevel === 'SEVERE' ? 'severe' : a.severityLevel === 'WARNING' ? 'warning' : a.severityLevel === 'INFO' ? 'info' : undefined,
  }
}
/** Meldungen kommen teils als HTML. Wir zeigen nur Text. */
export function clean(s: string): string {
  return s
    .replace(/<\s*(br|\/p|\/li|\/div)\s*\/?>/gi, '\n').replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&amp;/g, '&')
    .replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim()
}
export function notices(list: (MAlert[] | undefined)[], from?: string, to?: string): Notice[] {
  const seen = new Set<string>()
  const out: Notice[] = []
  for (const a of list.flat()) {
    if (!a) continue
    const active = !a.impactPeriod?.length || !from || !to || a.impactPeriod.some((p) => (!p.start || p.start <= to) && (!p.end || p.end >= from))
    if (!active) continue
    const n = toNotice(a)
    const key = n.title + (n.text ?? '')
    if (!n.title || seen.has(key)) continue
    seen.add(key)
    out.push(n)
  }
  return out.slice(0, 12)
}

/** "Gl1", "Gleis 7", "Fern 7" → "1", "7", "7" */
const cleanTrack = (t?: string) => t?.replace(/^(Gleis|Gl\.?|Fern|Bstg\.?|Bahnsteig)\s*(?=\d)/i, '').trim() || undefined

export function toCall(p: MPlace, rt: boolean): Call {
  return {
    id: p.stopId ?? `${p.lat},${p.lon}`, name: tidy(p.name), lat: p.lat, lon: p.lon,
    country: countryOf(p.stopId, p.lat, p.lon), tz: p.tz,
    arr: moment(p.scheduledArrival, p.arrival, rt, p.arrivalTimestampReason),
    dep: moment(p.scheduledDeparture, p.departure, rt, p.departureTimestampReason),
    ...berth(cleanTrack(p.track)), planTrack: berth(cleanTrack(p.scheduledTrack)).track,
    cancelled: p.cancelled || undefined,
    noBoard: p.pickupType === 'NOT_ALLOWED' || undefined, noAlight: p.dropoffType === 'NOT_ALLOWED' || undefined,
  }
}
/** "Wien Hauptbahnhof (Bahnsteige 3-12)" → "Wien Hbf", "Dachau Bahnhof" → "Dachau" */
export const tidy = (n: string) =>
  calm(n).replace(/^Estación de tren (de )?/i, '').replace(/ \((Rome|Milan|Florence|Venice|Naples|Turin|Genoa|Padua)\)$/, '').replace(/ C\.Le$/, ' C.le').replace(/^(?:S\+U|S|U) (.+?)(?: Bhf)? \(Berlin\)$/, 'Berlin $1').replace(/^(?:S\+U|S|U) (?=\p{Lu}\p{L}+ )/u, '').replace(/, (?=(Hbf|Hauptbahnhof)$)/, ' ').replace(/^Linz\/Donau/, 'Linz')
    .replace(/\s*\((Bahnsteig|Bstg|Gleis|Gl\.)[^)]*\)\s*$/i, '').replace(/(?<=\S )Hauptbahnhof\b/, 'Hbf').replace(/(?<=[^,]) (Bahnhof|Bf\.?)$/, '').replace(/ stasjon$/, '').replace(/ Hall( \d( - \d)?)+$/, '').trim()

/** "REGGIO DI CALABRIA CENTRALE" → "Reggio di Calabria Centrale" */
function calm(n: string): string {
  if (n.length < 5 || n !== n.toUpperCase() || !/\p{Lu}{4}/u.test(n)) return n
  return n.toLowerCase().replace(/(^|[\s'./(-])(\p{L})(\p{L}*)/gu, (all, a: string, b: string, c: string) =>
    a === ' ' && /^(di|del|della|dei|de|da|in|al|sul|sulla|la|le|d|e|y|am|an|der|im|bei)$/.test(b + c) ? all : a + (/^(hb|hbf)$/.test(b + c) ? (b + c === 'hb' ? 'HB' : 'Hbf') : b.toUpperCase() + c))
}

/** Rechtsformen und Abteilungen interessieren am Bahnsteig niemanden. */
const operatorName = (n?: string) =>
  n?.replace(/^OEBB\b/, 'ÖBB').replace(/\s+(AG|GmbH|Zrt\.|S\.A\.|SA)(?=\s|$)/g, '').replace(/\s+Kundenservice$/, '').replace(/^Österreichische Bundesbahnen$/, 'ÖBB Personenverkehr').replace(/^Schweizerische Bundesbahnen SBB$/, 'SBB').replace(/^TRENITALIA$/, 'Trenitalia').trim() || undefined

export function toLeg(l: MLeg): Leg {
  const rt = !!l.realTime
  if (!l.tripId || toMode(l.mode) === 'walk')
    return {
      type: 'walk', from: toCall(l.from, false), to: toCall(l.to, false), start: l.startTime, end: l.endTime,
      minutes: Math.round(l.duration / 60), meters: l.distance ? Math.round(l.distance) : undefined, polyline: geometry(l),
    }
  const from = toCall(l.from, rt)
  const to = toCall(l.to, rt)
  const calls = [from, ...(l.intermediateStops ?? []).map((p) => toCall(p, rt)), to]
  return {
    type: 'trip', tripId: l.tripId, line: lineName(toLine(l), l.tripFrom ? tidy(l.tripFrom.name) : from.name, l.tripTo ? tidy(l.tripTo.name) : to.name, l.tripId), headsign: l.headsign ? tidy(l.headsign) : undefined,
    origin: l.tripFrom && { id: l.tripFrom.stopId ?? '', name: tidy(l.tripFrom.name) },
    destination: l.tripTo && { id: l.tripTo.stopId ?? '', name: tidy(l.tripTo.name) },
    calls, live: rt, cancelled: !!l.cancelled, stay: l.interlineWithPreviousLeg || undefined,
    notices: notices([l.alerts, l.from.alerts, l.to.alerts], l.startTime, l.endTime),
    bikes: l.bikesAllowed, wheelchair: l.wheelchairAccessible ? l.wheelchairAccessible === 'ACCESSIBLE' : undefined,
    reservation: l.reservation === 'COMPULSORY' || undefined,
    polyline: geometry(l), feed: feedOf(l.source),
  }
}
const geometry = (l: MLeg) => (l.legGeometry?.points ? `${l.legGeometry.precision ?? 6}:${l.legGeometry.points}` : undefined)
const unpack = (s: string) => decodePolyline(s.slice(s.indexOf(':') + 1), Number(s.slice(0, s.indexOf(':'))))
/** Hängt die Wege zweier Abschnitte aneinander. Fehlt einer, geht es dort gerade von Halt zu Halt. */
function joinShapes(parts: Pick<TripLeg, 'calls' | 'polyline'>[]): string | undefined {
  if (!parts.some((p) => p.polyline)) return undefined
  return `5:${encodePolyline(parts.flatMap((p) => (p.polyline ? unpack(p.polyline) : p.calls.map((c): [number, number] => [c.lon, c.lat]))), 5)}`
}
const feedOf = (s?: string) => s?.split('/')[0].replace(/\.(gtfs|netex)?\.?zip$/i, '') || undefined

/** Ein durchgehender Zug, der im Datensatz an der Grenze geteilt ist, bleibt für Reisende einer. */
function joinThrough(legs: Leg[]): Leg[] {
  const out: Leg[] = []
  for (const l of legs) {
    const prev = out.at(-1)
    const same = prev?.type === 'trip' && l.type === 'trip' && l.stay && !!l.line.number && l.line.number === prev.line.number
    if (!same) {
      out.push(l)
      continue
    }
    const joint = prev.calls.at(-1)!
    joint.dep = l.calls[0].dep
    out[out.length - 1] = {
      ...prev, calls: [...prev.calls, ...l.calls.slice(1)], destination: l.destination ?? prev.destination, live: prev.live || l.live, cancelled: prev.cancelled || l.cancelled,
      notices: [...prev.notices, ...l.notices.filter((n) => !prev.notices.some((o) => o.title === n.title))],
      polyline: joinShapes([prev, l]),
    }
  }
  return out
}

export function toJourney(i: MItinerary, index = 0): Journey {
  const legs = joinThrough(i.legs.map(toLeg))
  // Der Weg von "Zürich HB" zu "Zürich HB" ist keiner: Ein anderer Datensatz führt denselben Bahnhof an anderer Stelle
  const idle = (l?: Leg) => l?.type === 'walk' && legs.length > 1 && !/^(START|END)$/.test(l.from.name + l.to.name) && sameStop(l.from.name, l.to.name)
  if (idle(legs[0])) legs.shift()
  if (idle(legs.at(-1))) legs.pop()
  const first = legs[0]
  const last = legs[legs.length - 1]
  const trips = legs.filter((l): l is TripLeg => l.type === 'trip')
  const head = trips[0]?.calls[0].dep
  const tail = trips.at(-1)?.calls.at(-1)?.arr
  // Fußweg vor dem ersten und nach dem letzten Zug wird mit verschoben
  const lead = first?.type === 'walk' && head ? first.minutes : 0
  const trail = last?.type === 'walk' && tail && trips.length ? last.minutes : 0
  const dep = head ? shift(head, -lead) : { plan: i.startTime, basis: 'plan' as const }
  const arr = tail ? shift(tail, trail) : { plan: i.endTime, basis: 'plan' as const }
  return {
    id: i.id || `${i.startTime}-${index}`, dep, arr,
    minutes: Math.round((Date.parse(arr.live ?? arr.plan) - Date.parse(dep.live ?? dep.plan)) / 60000),
    transfers: Math.max(0, trips.filter((t) => !t.stay).length - 1), legs,
  }
}
function shift(m: Moment, min: number): Moment {
  if (!min) return m
  const s = (t: string) => new Date(Date.parse(t) + min * 60000).toISOString()
  return { ...m, plan: s(m.plan), live: m.live && s(m.live) }
}

export function toTrip(i: MItinerary): Trip {
  const legs = i.legs.map(toLeg).filter((l): l is TripLeg => l.type === 'trip')
  const [head, ...rest] = legs
  if (!head) throw new Error('Leerer Zuglauf')
  if (rest.length) head.polyline = joinShapes(legs)
  for (const r of rest) {
    // Durchgebundene Züge: der gemeinsame Halt wird zusammengelegt
    const joint = head.calls.at(-1)!
    if (joint.name === r.calls[0].name) {
      joint.dep = r.calls[0].dep
      head.calls.push(...r.calls.slice(1))
    } else head.calls.push(...r.calls)
    head.notices.push(...r.notices.filter((n) => !head.notices.some((o) => o.title === n.title)))
    head.destination = r.destination ?? head.destination
  }
  return { ...head, origin: { id: head.calls[0].id, name: head.calls[0].name }, destination: { id: head.calls.at(-1)!.id, name: head.calls.at(-1)!.name }, updatedAt: new Date().toISOString() }
}

export function toRow(s: MStopTime, arrivals: boolean): BoardRow | undefined {
  const rt = !!s.realTime
  const c = toCall(s.place, rt)
  const at = arrivals ? c.arr : c.dep
  if (!at) return undefined
  const via = (arrivals ? s.previousStops : s.nextStops)?.map((p) => tidy(p.name))
  return {
    tripId: s.tripId, line: lineName(toLine(s), s.tripFrom ? tidy(s.tripFrom.name) : undefined, s.tripTo ? tidy(s.tripTo.name) : undefined, s.tripId),
    // Die ÖBB teilt Züge an der Grenze. Der Zugzielanzeiger nennt trotzdem das echte Ziel.
    direction: tidy(arrivals ? s.tripFrom?.name ?? '' : (/_at-Railway/.test(s.tripId) && s.headsign) || s.tripTo?.name || s.headsign || ''),
    origin: s.tripFrom && tidy(s.tripFrom.name), at, tz: c.tz, track: c.track, planTrack: c.planTrack, sector: c.sector,
    cancelled: !!(s.cancelled || s.tripCancelled || s.place.cancelled), stopName: c.name, live: rt,
    via: via && highlights(arrivals ? via.slice(1) : via.slice(0, -1)),
    path: arrivals ? undefined : s.nextStops?.flatMap((p) => (p.cancelled || !(p.arrival ?? p.scheduledArrival) ? [] : [{ n: tidy(p.name), t: (p.arrival ?? p.scheduledArrival)! }])),
  }
}
/** Drei Zwischenhalte, bevorzugt große Bahnhöfe. */
export function highlights(names: string[]): string[] {
  if (names.length <= 3) return names
  const big = names.map((n, i) => ({ n, i, s: /\b(Hbf|HB|Hauptbahnhof|Centrale?|Centraal|hl\.\s?n)/i.test(n) ? 2 : /\b(Bahnhof|Bf|Flughafen|Airport|Gare)\b/i.test(n) ? 1 : 0 }))
  const top = big.sort((a, b) => b.s - a.s || a.i - b.i).slice(0, 3)
  return top.sort((a, b) => a.i - b.i).map((x) => x.n)
}

export function toStation(m: MMatch): Station {
  const areas = (m.areas ?? []).filter((a) => a.adminLevel >= 3 && !/church|kirche|bistum|dioce|erzbis/i.test(a.name) && !/^\d+$/.test(a.name))
  const region = areas.find((a) => a.default && a.adminLevel <= 8 && !m.name.includes(a.name)) ?? areas.find((a) => a.adminLevel === 4) ?? areas.find((a) => a.adminLevel >= 5 && a.adminLevel <= 8)
  const kind = m.type === 'STOP' ? 'stop' : m.type === 'ADDRESS' ? 'address' : 'place'
  const name = kind === 'address' && m.street ? `${m.street}${m.houseNumber ? ` ${m.houseNumber}` : ''}` : tidy(m.name)
  return {
    id: kind === 'stop' ? m.id : `${m.lat.toFixed(5)},${m.lon.toFixed(5)}`, name, lat: m.lat, lon: m.lon, kind,
    country: (countryAt(m.lat, m.lon) ? undefined : m.country?.toUpperCase()) || countryOf(kind === 'stop' ? m.id : undefined, m.lat, m.lon),
    region: region?.name === name ? undefined : region?.name,
    modes: m.modes ? [...new Set(m.modes.map(toMode))] : undefined,
  }
}


export function toMapTrain(s: MSegment, precision: number, zoom: number): MapTrain | undefined {
  const t = s.trips[0]
  if (!t) return undefined
  const raw = toLine({ mode: s.mode, displayName: t.displayName, routeShortName: t.routeShortName, tripId: t.tripId })
  // Die Karte nennt keinen Betreiber. Eine nackte Zahl in der Schweiz ist aber eine S-Bahn oder ein IR.
  if (/^\d{1,2}$/.test(raw.name) && [s.from, s.to].some((p) => countryAt(p.lat, p.lon) === 'CH')) raw.operator = 'SBB'
  const line = lineName(raw, undefined, undefined, t.tripId)
  if (!isRail(line.mode)) return undefined
  const digits = zoom <= 7 ? 100 : 1000
  return {
    id: t.tripId, name: line.name, mode: line.mode, live: !!s.realTime,
    delay: Math.round((Date.parse(s.arrival) - Date.parse(s.scheduledArrival)) / 60000),
    dep: s.departure, arr: s.arrival, from: tidy(s.from.name), to: tidy(s.to.name), tz: s.from.tz,
    path: simplify(decodePolyline(s.polyline, precision), zoom <= 5 ? 0.03 : zoom <= 6 ? 0.015 : zoom <= 8 ? 0.005 : 0.0015).map(([x, y]) => [Math.round(x * digits) / digits, Math.round(y * digits) / digits]),
  }
}

/** "EN 50462" sagt mehr als "62N", und "IC 416" reicht statt "IC 416 Carpatia". */
function better(a: Line, b: Line): Line {
  const good = (l: Line) => /^\p{Lu}{1,5}\s?\d/u.test(l.name)
  return good(a) !== good(b) ? (good(a) ? a : b) : a.name.length <= b.name.length ? a : b
}

const LONG = /^(highspeed|longdistance|night)$/
/** An diesen Bahnhöfen teilen Datensätze durchgehende Züge */
export const BORDER = /^(Hegyeshalom|B[řr]eclav|K[úu]ty|Dev[íi]nska Nov[áa] Ves|Marchegg|Tarvisio Boscoverde|Jesenice|Spielfeld-Stra[ßs]|Passau Hbf|Salzburg Hbf|Kufstein|Buchs ?\(?SG\)?|Lindau-Reutin|Brenner\b|Brennero|Chiasso|Domodossola|Basel Bad|Kehl|Aachen Hbf|Emmerich|Bad Bentheim|Frankfurt ?\(Oder\)|G[öo]rlitz|D[ěe][čc][íi]n|Cheb|Schirnding|Padborg|Flensburg|[ŠS]t[úu]rovo|Szob|L[őo]k[öo]sh[áa]za|Curtici|Z[áa]hony|Gy[ée]k[ée]nyes|Rosenbach|Villa Opicina|Ventimiglia|Modane|Irun|Hendaye|Bohum[íi]n|Zebrzydowice|Horn[íi] Dvo[řr]i[šs]t[ěe]|Summerau|Gm[üu]nd)/
/** Grenzzüge stehen in mehreren Datensätzen. Es zählt der mit Echtzeit, ergänzt um Gleis und Betreiber. */
export function mergeTwins(rows: BoardRow[]): BoardRow[] {
  const out: BoardRow[] = []
  for (const r of rows) {
    const i = out.findIndex((o) => {
      if (Math.abs(Date.parse(o.at.plan) - Date.parse(r.at.plan)) > 120_000) return false
      if (o.tripId === r.tripId) return true
      const facing = sameStop(o.direction, r.direction) || !!o.via?.some((v) => r.via?.includes(v))
      // Ein Datensatz nennt den Zug nur "IC", der andere "IC 282": gleiche Minute, gleiches Gleis, gleicher Weg
      if (!o.line.number !== !r.line.number && o.line.category === r.line.category && o.at.plan === r.at.plan && !!o.track && o.track === r.track && isRail(o.line.mode)) return true
      // Kurze Nummern sind oft Liniennummern: Jeder Flytoget heißt "1", egal wohin
      return o.line.number && r.line.number ? o.line.number === r.line.number && isRail(o.line.mode) === isRail(r.line.mode) && (o.line.number.length > 2 || facing || (LONG.test(o.line.mode) && LONG.test(r.line.mode) && /^\p{L}{2,3} \d+$/u.test(o.line.name) && /^\p{L}{2,3} \d+$/u.test(r.line.name) && (!o.track || !r.track || o.track === r.track))) : o.line.name === r.line.name && o.direction === r.direction && o.track === r.track && o.at.plan === r.at.plan
    })
    if (i < 0) {
      out.push(r)
      continue
    }
    const o = out[i]
    const [best, other] = r.live && !o.live ? [r, o] : [o, r]
    // Ein Datensatz endet oft an der Grenze. Als Ziel zählt der, der weiter fährt.
    const far = BORDER.test(best.direction) && !BORDER.test(other.direction) ? other : best
    out[i] = {
      ...best, direction: far.direction, origin: far.origin ?? best.origin, track: best.track ?? other.track, planTrack: best.planTrack ?? other.planTrack, cancelled: best.cancelled,
      via: best.via && best.via.length >= (other.via?.length ?? 0) ? best.via : other.via,
      path: (best.path?.length ?? 0) >= (other.path?.length ?? 0) ? best.path : other.path,
      line: { ...better(best.line, other.line), title: best.line.title ?? other.line.title, number: best.line.number ?? other.line.number, operator: best.line.operator ?? other.line.operator },
    }
  }
  // Kurswagen haben eigene, fünfstellige Nummern, hängen aber am selben Zug. Was sie über die Echtzeit wissen, bleibt.
  const coach = (r: BoardRow) => LONG.test(r.line.mode) && /^\d{5}$/.test(r.line.number ?? '')
  const lead = (r: BoardRow) => out.findIndex((o) => !coach(o) && o.at.plan === r.at.plan && o.direction === r.direction && o.line.category === r.line.category)
  for (const r of out.filter(coach)) {
    const i = lead(r)
    if (i < 0) continue
    if (r.live && !out[i].live) out[i] = { ...r, line: { ...out[i].line, operator: out[i].line.operator ?? r.line.operator }, track: r.track ?? out[i].track }
    out.splice(out.indexOf(r), 1)
  }
  return out
}
