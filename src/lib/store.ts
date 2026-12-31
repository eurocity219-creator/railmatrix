/** Kleine, beobachtbare Speicher. Alles bleibt auf dem Gerät. */
import { sameStop } from '../../shared/names.ts'
import { guess } from '../lang/list.ts'
import type { Journey, Station } from '../../shared/types.ts'

export interface Store<V> { get(): V; set(next: V | ((old: V) => V)): void; subscribe(fn: () => void): () => void }
export function store<V>(key: string, initial: V): Store<V> {
  let value = initial
  try {
    const raw = localStorage.getItem(key)
    if (raw) value = Array.isArray(initial) ? JSON.parse(raw) : { ...initial, ...JSON.parse(raw) }
  } catch { /* privater Modus oder gesperrter Speicher */ }
  const listeners = new Set<() => void>()
  return {
    get: () => value,
    set(next) {
      value = typeof next === 'function' ? (next as (o: V) => V)(value) : next
      try {
        localStorage.setItem(key, JSON.stringify(value))
      } catch { /* voll oder gesperrt, dann gilt es bis zum Schließen */ }
      listeners.forEach((l) => l())
    },
    subscribe(fn) {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
  }
}

export interface Settings { lang: string; theme: 'auto' | 'light' | 'dark'; demo: boolean; pass?: boolean; /** Tippgefühl abgeschaltet */ still?: boolean }
export const settings = store<Settings>('rm.settings', { lang: typeof navigator === 'undefined' ? 'de' : guess(navigator.languages ?? [navigator.language]), theme: 'auto', demo: import.meta.env.VITE_DEMO_ONLY === '1' })

export interface Options { modes: string[]; max?: number; buffer: number; wheelchair: boolean; bike: boolean; nores: boolean }
export const NO_OPTIONS: Options = { modes: [], buffer: 0, wheelchair: false, bike: false, nores: false }
export interface Draft { from?: Station; to?: Station; via?: Station; options: Options }
/** Zeitwahl der letzten Suche, damit "Ändern" dort weitermacht. Gilt nur, solange die App offen ist. */
export const revisit: { time?: string; arrive?: boolean } = {}
export const draft = store<Draft>('rm.draft', { options: NO_OPTIONS })

export interface Recent { from: Station; to: Station; via?: Station }
export const recents = store<Recent[]>('rm.recents', [])
export const recentStations = store<Station[]>('rm.stations', [])

export interface SavedJourney { id: string; from: string; to: string; journey: Journey; at: string; demo?: boolean }
export interface SavedTrain { id: string; name: string; from: string; to: string; dep: string; /** Planmäßiges Ende der eigenen Fahrt */ arr?: string; /** Ein- und Ausstieg */ ab?: string; an?: string; tz?: string; demo?: boolean }
export const savedJourneys = store<SavedJourney[]>('rm.journeys', [])
export const savedTrains = store<SavedTrain[]>('rm.trains', [])
export const savedStations = store<Station[]>('rm.favourites', [])

/** Kennungen wechseln je nach Datensatz. Gleicher Name am gleichen Ort ist derselbe Bahnhof. */
export const sameStation = (a?: Pick<Station, 'id' | 'name' | 'lat' | 'lon'>, b?: Pick<Station, 'id' | 'name' | 'lat' | 'lon'>): boolean =>
  a === b || (!!a && !!b && (a.id === b.id || (sameStop(a.name, b.name) && (!a.lat || !b.lat || (Math.abs(a.lat - b.lat) < 0.01 && Math.abs(a.lon - b.lon) < 0.015)))))
export function remember(r: Recent) {
  recents.set((old) => [r, ...old.filter((o) => !sameStation(o.from, r.from) || !sameStation(o.to, r.to) || !sameStation(o.via, r.via))].slice(0, 6))
  for (const s of [r.to, r.from]) rememberStation(s)
}
export function rememberStation(s: Station) {
  recentStations.set((old) => [s, ...old.filter((o) => !sameStation(o, s))].slice(0, 8))
}
