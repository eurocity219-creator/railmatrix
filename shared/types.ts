/** Das einheitliche Format, in das jede Quelle übersetzt wird. Zeiten sind ISO-Strings in UTC. */

export type Mode =
  | 'highspeed' | 'longdistance' | 'night' | 'regionalfast' | 'regional' | 'suburban'
  | 'subway' | 'tram' | 'bus' | 'coach' | 'ferry' | 'cable' | 'air' | 'other' | 'walk'

/** Woher eine Zeit stammt. */
export type Basis = 'observed' | 'predicted' | 'propagated' | 'plan'

export interface Station {
  id: string
  name: string
  lat: number
  lon: number
  kind: 'stop' | 'address' | 'place'
  country?: string
  region?: string
  modes?: Mode[]
}

export interface Moment {
  plan: string
  live?: string
  basis: Basis
  /** Quelle, falls sie von der Basisquelle abweicht */
  src?: SourceId
}

export interface Notice {
  title: string
  text?: string
  cause?: string
  effect?: string
  url?: string
  from?: string
  until?: string
  severity?: 'info' | 'warning' | 'severe'
}

export interface Call {
  id: string
  name: string
  lat: number
  lon: number
  country?: string
  tz?: string
  arr?: Moment
  dep?: Moment
  track?: string
  planTrack?: string
  /** Abschnitt am Bahnsteig, zum Beispiel A–C */
  sector?: string
  trackSrc?: SourceId
  /** Der ganze Halt entfällt */
  cancelled?: boolean
  /** Nur Ankunft oder nur Abfahrt entfällt: Der Zug beginnt oder endet heute hier */
  arrCancelled?: boolean
  depCancelled?: boolean
  noBoard?: boolean
  noAlight?: boolean
  extra?: boolean
  load?: { first?: number; second?: number }
  notices?: Notice[]
}

export interface Line {
  /** "RJX 68", "S1", "RE 5" */
  name: string
  category: string
  /** Zugnummer, falls bekannt */
  number?: string
  mode: Mode
  operator?: string
  operatorUrl?: string
  color?: string
  textColor?: string
  /** Name des Zuges, wenn er einen hat: "Kálmán Imre" */
  title?: string
}

/** Ein Teil eines Zuges, der unterwegs geteilt wird */
export interface Portion { tripId: string; line: string; to: string; via: string[]; /** Ab diesem Halt fahren die Teile getrennt */ splitAt: string; title?: string }
/** Ein anderer Zug bringt einen deutlich früher ans selbe Ziel */
export interface Detour { to: string; /** So viele Minuten dauert dieser Zug länger */ longer: number; /** Darüber fährt nur der langsame */ via: string[]; faster?: { tripId: string; name: string; at: string; tz?: string; track?: string; arr: string } }
/** Leicht zu verwechseln: gleiches Ziel, gleicher Bahnhof, falscher Zug */
export interface Lookalike { /** slow: gleiches Ziel, viel länger. skips: hält dort nicht. before: steht kurz vorher am selben Gleis */ kind: 'slow' | 'skips' | 'before'; tripId: string; name: string; at: string; tz?: string; track?: string; direction: string; via: string[]; /** Kommt so viel später an, oder gar nicht dort */ longer?: number }
export interface Alike { detour?: Detour; portions?: Portion[]; wrong: Lookalike[]; updatedAt: string }

export interface TripLeg {
  type: 'trip'
  tripId: string
  line: Line
  headsign?: string
  origin?: { id: string; name: string }
  destination?: { id: string; name: string }
  calls: Call[]
  live: boolean
  cancelled: boolean
  notices: Notice[]
  bikes?: boolean
  wheelchair?: boolean
  reservation?: boolean
  /** Durchgehend sitzen bleiben ab dem vorigen Abschnitt */
  stay?: boolean
  polyline?: string
  feed?: string
}

export interface WalkLeg {
  type: 'walk'
  from: Call
  to: Call
  start: string
  end: string
  minutes: number
  meters?: number
  polyline?: string
}

export type Leg = TripLeg | WalkLeg

export interface Journey {
  id: string
  dep: Moment
  arr: Moment
  minutes: number
  transfers: number
  legs: Leg[]
  /** Wann die Zeiten geholt wurden */
  updatedAt?: string
}

export interface JourneyList {
  journeys: Journey[]
  earlier?: string
  later?: string
  demo?: boolean
  updatedAt: string
}

export interface BoardRow {
  tripId: string
  line: Line
  direction: string
  origin?: string
  at: Moment
  tz?: string
  track?: string
  planTrack?: string
  /** Abschnitt am Bahnsteig, zum Beispiel A–C */
  sector?: string
  cancelled: boolean
  stopName: string
  via?: string[]
  reasons?: Reason[]
  live: boolean
  src?: SourceId
  portions?: Portion[]
  detour?: Detour
  /** Weg des Zuges mit Ankunftszeiten. Bleibt auf dem Server. */
  path?: { n: string; t: string }[]
}

export interface Board {
  station: Station
  arrivals: boolean
  rows: BoardRow[]
  earlier?: string
  later?: string
  sources: SourceReport[]
  notices: Notice[]
  /** Bei wie vielen Zügen zwei Quellen dieselbe Zeit nennen */
  checks?: { agree: number; differ: number }
  demo?: boolean
  updatedAt: string
}

export type SourceId = 'transitous' | 'dbf' | 'db' | 'ch' | 'fi' | 'no' | 'be' | 'at' | 'ie' | 'gb' | 'se' | 'own' | 'demo'

export interface SourceReport {
  id: SourceId
  state: 'ok' | 'nomatch' | 'error' | 'off'
  /** Verspätung in Minuten, die diese Quelle nennt */
  delay?: number
  /** Halt, auf den sich die Angabe bezieht */
  at?: string
  cancelled?: boolean
  checkedAt: string
  detail?: string
}

export interface Reason {
  text: string
  textEn?: string
  src: SourceId
  at?: string
  kind: 'delay' | 'quality' | 'info'
  /** Ausführlicher Text der Meldung, und ihr Titel, damit sie nicht doppelt erscheint */
  detail?: string
  notice?: string
}

export interface DelayStep {
  from: string
  to: string
  /** Halt, wenn die Verspätung beim Aufenthalt entstand */
  dwell: boolean
  minutes: number
  /** Noch nicht passiert, nur vorhergesagt */
  ahead?: boolean
}

export interface Turnaround {
  tripId: string
  line: Line
  /** Woher der Zug kommt bzw. wohin er danach fährt */
  place: string
  at: Moment
  tz?: string
  track?: string
  cancelled: boolean
  planMinutes: number
  liveMinutes?: number
  certainty: 'confirmed' | 'likely' | 'possible'
  evidence: ('track' | 'line' | 'operator' | 'route' | 'vehicle' | 'only')[]
  vehicles?: string[]
}

export interface ReachSpot { name: string; lat: number; lon: number; minutes: number; /** Zahl der Züge, 1 heißt direkt */ trains: number }
export interface Reach { spots: ReachSpot[]; limit: number; /** Obergrenze der Quelle in Minuten */ max: number; time: string }
/** Vorschläge auf die Frage „Worauf hast du heute Lust?“ */
export interface Idea {
  id: string; name: string; land: string; lat: number; lon: number; wiki: string; tags: string[]
  /** Fahrzeit ab Start, Zahl der Züge */
  minutes: number; trains: number
  /** Fehlt, wenn unser Satz nicht belegt ist. Dann zeigt die App den Anfang des Wikipedia-Artikels. */
  why?: string; tip?: string
  /** Als Zwischenstopp: so weit ist es danach noch ans Ziel, und so viel länger wird die Reise insgesamt */
  onward?: number; extra?: number
}
export interface Ideas { ideas: Idea[]; /** Einleitung der KI */ say?: string; ai: boolean; /** Was wir aus dem Wunsch herausgelesen haben */ tags: string[]; limit: number; time: string }
/** Was Reisende im Zug selbst melden: wie voll, welcher Wagen, wohin er fährt */
export interface CrowdReport { level?: 1 | 2 | 3; coach?: string; sector?: string; to?: string; at: string }
export interface Crowd { count: number; level?: number; coaches: { coach: string; level?: number; sector?: string; to?: string; n: number }[]; at?: string }
/** Ein Bild aus Wikimedia Commons, nie ohne Lizenz */
export interface Shot { image: string; width?: number; height?: number; author?: string; license: string; licenseUrl?: string; file?: string }
export interface Photo { /** Sprache des Textes */ lang?: string; title: string; page?: string; text?: string; /** Zu jeder angefragten Datei ein Bild oder null, sonst das Titelbild des Artikels */ shots: (Shot | null)[] }

export interface Coach {
  number?: string
  type: string
  /** Bauart, zum Beispiel "M7" oder "Edm" */
  model?: string
  /** Fahrzeugnummer am Wagen */
  id?: string
  seats?: { first?: number; second?: number }
  /** Länge in Metern */
  length?: number
  classes: number[]
  sector?: string
  offers: string[]
  closed?: boolean
}

export interface Formation {
  station: string
  track?: string
  coaches: Coach[]
  src: SourceId
  /** Nur der Plan des Jahres, nicht der Zug von heute */
  planned?: boolean
}

export interface Trip extends TripLeg {
  updatedAt: string
  demo?: boolean
}

export interface Insight {
  trip: Trip
  reasons: Reason[]
  steps: DelayStep[]
  before?: Turnaround
  after?: Turnaround
  /** Späteste Abfahrt, die sich aus der Ankunft des Zubringers ergibt */
  knockOn?: { minutes: number; at: string }
  formation?: Formation
  vehicles?: string[]
  sources: SourceReport[]
  check?: Check
}

/** Was mehrere Quellen unabhängig voneinander über denselben Halt sagen */
export interface Check { stop: string; plan: string; tz?: string; values: { src: SourceId; delay: number }[]; /** Diese Quelle zeigt RailMatrix an */ shown?: SourceId }

export interface MapTrain {
  id: string
  name: string
  mode: Mode
  live: boolean
  delay: number
  dep: string
  arr: string
  from: string
  to: string
  tz?: string
  /** [lon, lat] */
  path: [number, number][]
}

export interface MapTrains {
  trains: MapTrain[]
  demo?: boolean
  updatedAt: string
}

export interface SourceStatus {
  id: SourceId
  name: string
  area: string
  gives: string[]
  keyless: boolean
  state: 'ok' | 'error' | 'off'
  ms?: number
  detail?: string
  url: string
}

export interface Coverage {
  country: string
  station: string
  trains: number
  /** Züge in den nächsten drei Stunden, und wie viele davon Echtzeit haben */
  soon: number
  live: number
  operators: string[]
  sources: SourceId[]
  checked: boolean
}

/** Antwort des Kontos. `data` ist verschlüsselt. */
export interface AccountReply { state: 'ok' | 'none' | 'newer' | 'bad' | 'busy'; rev?: number; data?: string }

export interface ApiError {
  error: 'not_found' | 'bad_request' | 'upstream' | 'busy' | 'timeout'
  message: string
}
