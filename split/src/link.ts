/** Merkt sich Eingaben auf dem Gerät und macht aus einem Plan einen Link, der überall dasselbe zeigt. */
import type { Station } from '../../shared/types.ts'
import { type PassId, PASSES } from './passes.ts'

export interface Plan { from: Station; to: Station; date: string; time: string; passes: PassId[]; /** Zugnamen und Abfahrt */ train?: string; cuts: string[] }
const pack = (s: Station) => [s.name, s.lat.toFixed(4), s.lon.toFixed(4), s.country ?? ''].join('~')
function unpack(v: string | null): Station | undefined {
  const [name, a, b, country] = (v ?? '').split('~')
  const [lat, lon] = [Number(a), Number(b)]
  if (!name || !a || !b || !(Math.abs(lat) <= 90) || !(Math.abs(lon) <= 180)) return undefined
  return { id: `stop:${lat.toFixed(4)},${lon.toFixed(4)}`, name: name.slice(0, 80), lat, lon, country: /^[A-Z]{2}$/.test(country ?? '') ? country : undefined, kind: 'stop' }
}
export function planQuery(p: Plan): string {
  const q = new URLSearchParams({ von: pack(p.from), nach: pack(p.to), am: p.date, ab: p.time })
  if (p.passes.length) q.set('karte', p.passes.join('.'))
  if (p.train) q.set('zug', p.train)
  if (p.cuts.length) q.set('teil', p.cuts.join('~'))
  return q.toString()
}
export function planLink(p: Plan): string {
  const demo = new URLSearchParams(location.search).get('demo') === '1' ? '&demo=1' : ''
  return `${location.origin}${location.pathname}?${planQuery(p)}${demo}`
}
/** Alles aus dem Link wird geprüft. Fehlt Start oder Ziel, gibt es keinen Plan. */
export function readPlan(search: string): Plan | undefined {
  const q = new URLSearchParams(search)
  const from = unpack(q.get('von'))
  const to = unpack(q.get('nach'))
  if (!from || !to) return undefined
  const date = /^20\d\d-\d\d-\d\d$/.test(q.get('am') ?? '') ? q.get('am')! : ''
  const time = /^\d\d:\d\d$/.test(q.get('ab') ?? '') ? q.get('ab')! : '08:00'
  if (!date) return undefined
  return { from, to, date, time, passes: PASSES.map((p) => p.id).filter((id) => (q.get('karte') ?? '').split('.').includes(id)), train: q.get('zug')?.slice(0, 200) || undefined, cuts: (q.get('teil') ?? '').split('~').filter(Boolean).slice(0, 20) }
}

const KEY = 'teilstrecke.'
export function recall<T>(key: string, fallback: T): T {
  try { return (JSON.parse(localStorage.getItem(KEY + key) ?? 'null') as T) ?? fallback } catch { return fallback }
}
export function remember(key: string, value: unknown) {
  try {
    localStorage.setItem(KEY + key, JSON.stringify(value))
    // Alte Preise nicht ewig sammeln
    const old = Object.keys(localStorage).filter((k) => k.startsWith(`${KEY}preise:`)).sort((a, b) => a.slice(-10).localeCompare(b.slice(-10)))
    for (const k of old.slice(0, Math.max(0, old.length - 30))) localStorage.removeItem(k)
  } catch { /* privater Modus: dann eben ohne Gedächtnis */ }
}
