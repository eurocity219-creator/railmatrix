import { useSyncExternalStore } from 'react'
import de, { type Key } from '../lang/de.ts'
import en from '../lang/en.ts'
import { tongue } from '../lang/list.ts'
import { settings, store } from './store.ts'

export type T = (key: Key, vars?: Record<string, string | number>) => string
export type { Key }
type Table = Partial<Record<Key, string>>
/** Deutsch und Englisch sind immer da, alle anderen kommen erst, wenn jemand sie wählt. */
const tables: Record<string, Table> = { de, en }
const files = import.meta.glob<{ default: Table }>(['../lang/*.ts', '!../lang/{de,en,list}.ts'])
/** Zählt hoch, sobald eine Sprache geladen ist */
const loaded = store('rm.lang-ready', { n: 0 })
const asked = new Set<string>()
export async function loadLang(code: string) {
  const file = files[`../lang/${code}.ts`]
  if (tables[code] || !file || asked.has(code)) return
  asked.add(code)
  try {
    tables[code] = (await file()).default
    made.delete(code)
    loaded.set((o) => ({ n: o.n + 1 }))
  } catch { asked.delete(code) }
}
export function useT(): T {
  const s = useSyncExternalStore(settings.subscribe, settings.get)
  useSyncExternalStore(loaded.subscribe, loaded.get)
  if (!tables[s.lang]) void loadLang(s.lang)
  return translate(s.lang)
}
const made = new Map<string, T>()
export function translate(lang: string): T {
  let t = made.get(lang)
  if (!t) {
    const table = tables[lang]
    // Fehlt ein Text, springt Englisch ein
    const say = (key: Key) => table?.[key] ?? en[key]
    t = (key, vars) => (vars ? say(key).replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? '')) : say(key))
    if (table) made.set(lang, t)
    else return t
  }
  return t
}
/** Texte zu Zügen und Orten gibt es auf Deutsch und Englisch. Alle anderen Sprachen sehen Englisch. */
export const german = () => settings.get().lang === 'de'
export const locale = () => tongue(settings.get().lang)?.locale ?? 'en-GB'
