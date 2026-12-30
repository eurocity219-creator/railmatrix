import type { BoardRow, Formation, Line, Notice, Reason, SourceId, SourceReport, Station, Trip } from '../../shared/types.ts'

/** `soft`: Die Quelle nennt 0 Minuten, sagt aber nicht, ob sie den Zug wirklich verfolgt. */
export interface Live { at: string; seen: boolean; soft?: boolean }

/** Was eine nationale Quelle über einen Halt weiß. Zeiten in UTC-ISO. */
export interface StopUpdate {
  name?: string
  planArr?: string
  planDep?: string
  arr?: Live
  dep?: Live
  track?: string
  planTrack?: string
  cancelled?: boolean
  arrCancelled?: boolean
  depCancelled?: boolean
  extra?: boolean
  load?: { first?: number; second?: number }
}

export interface Findings {
  report: SourceReport
  updates?: StopUpdate[]
  reasons?: Reason[]
  notices?: Notice[]
  formation?: Formation
  vehicles?: string[]
  cancelled?: boolean
  /** Namen der Halte, die laut Quelle entfallen */
  dropped?: string[]
}

export interface BoardUpdate {
  /** Teil der Fahrtkennung, wenn die Quelle dieselben Kennungen benutzt */
  key?: string
  number?: string
  name?: string
  category?: string
  other?: string
  plan: string
  live?: string
  soft?: boolean
  /** Weitere Halte, die laut Quelle entfallen */
  dropped?: string[]
  track?: string
  planTrack?: string
  cancelled?: boolean
  reasons: Reason[]
}

export interface BoardFindings { report: SourceReport; updates: BoardUpdate[]; notices?: Notice[] }

export interface Source {
  id: SourceId
  countries: string[]
  enabled(): boolean
  trip?(trip: Trip, now: number): Promise<Findings | undefined>
  board?(station: Station, rows: BoardRow[], arrivals: boolean, now: number): Promise<BoardFindings | undefined>
  /** Fahrzeugnummern eines Zuges, um eine Wende zu bestätigen */
  vehicles?(line: Line, day: string): Promise<string[]>
  ping?(): Promise<void>
}

export const report = (id: SourceId, state: SourceReport['state'], more: Partial<SourceReport> = {}): SourceReport =>
  ({ id, state, checkedAt: new Date().toISOString(), ...more })

/** Betriebstag eines Zuges. Nach Mitternacht zählt noch der Tag davor, er steht vorne in der Kennung. */
export const serviceDay = (tripId: string): string | undefined => tripId.match(/^(\d{4})(\d\d)(\d\d)_/)?.slice(1).join('-')

export const digits = (s?: string) => s?.match(/\d+/)?.[0]?.replace(/^0+(?=\d)/, '')

export { plain, sameStop } from '../../shared/names.ts'
