import type { BoardRow, Formation, Notice, Reason, SourceId, SourceReport, Station, Trip } from '../../shared/types.ts'

/** Was eine nationale Quelle über einen Halt weiß. Zeiten in UTC-ISO. */
export interface StopUpdate {
  name?: string
  planArr?: string
  planDep?: string
  arr?: { at: string; seen: boolean }
  dep?: { at: string; seen: boolean }
  track?: string
  planTrack?: string
  cancelled?: boolean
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
  vehicles?(number: string, day: string, category: string): Promise<string[]>
  ping?(): Promise<void>
}

export const report = (id: SourceId, state: SourceReport['state'], more: Partial<SourceReport> = {}): SourceReport =>
  ({ id, state, checkedAt: new Date().toISOString(), ...more })

export const digits = (s?: string) => s?.match(/\d+/)?.[0]?.replace(/^0+(?=\d)/, '')

/** Bahnhofsnamen vergleichbar machen: "St. Pölten Hauptbahnhof" ~ "St.Pölten Hbf" */
export function plain(s: string): string {
  return s
    .toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/ß/g, 'ss')
    .replace(/hauptbahnhof|hbf\.?|\bhb\b|centraal|centrale|central|bahnhof|\bbf\b|station/g, '')
    .replace(/\bsankt\b|\bst\b\.?/g, 'st').replace(/\([^)]*\)/g, '').replace(/[^a-z0-9а-яα-ω]/g, '')
}
export const sameStop = (a: string, b: string): boolean => {
  // Zweisprachige Namen: "Brugge / Bruges"
  if (a.includes(' / ')) return a.split(' / ').some((p) => sameStop(p, b))
  if (b.includes(' / ')) return sameStop(b, a)
  const x = plain(a)
  const y = plain(b)
  return !!x && !!y && (x === y || (Math.min(x.length, y.length) >= 4 && (x.startsWith(y) || y.startsWith(x))))
}
