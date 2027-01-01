/**
 * Textprüfung: Steht das, was wir über einen Ort oder ein Wahrzeichen schreiben, auch in dessen Wikipedia-Artikel?
 * Geprüft werden Namen, Zahlen und Superlative. Was fehlt, kommt als Liste zurück und wird in shared/checked.ts nicht freigegeben.
 */
import { ALL_MARKS as LANDMARKS, distance } from '../shared/landmarks.ts'
import { PLACES } from '../shared/places.ts'
import { load, query } from './http.ts'

interface Page { title: string; missing?: boolean; pageprops?: { disambiguation?: string }; coordinates?: { lat: number; lon: number }[]; revisions?: { slots: { main: { content: string } } }[] }
interface Reply { query?: { pages?: Page[]; normalized?: { from: string; to: string }[]; redirects?: { from: string; to: string }[] }; continue?: Record<string, string> }

export interface Proof { id: string; wiki: string; found?: string; /** Kilometer zwischen unserem Punkt und dem des Artikels */ off?: number; at?: [number, number]; /** Wörter und Zahlen, die im Artikel nicht vorkommen */ lacks: string[]; km?: boolean; year?: boolean }

const plain = (s: string) => s.normalize('NFKD').replace(/\p{M}/gu, '').replace(/ß/g, 'ss').replace(/[\u2010-\u2015-]/g, ' ').toLowerCase()
/** Wikitext ohne Verweise auf Dateien und ohne Auszeichnung, Zahlen mit Komma als Dezimalzeichen */
export const bare = (s: string) => plain(s.replace(/<!--[\s\S]*?-->/g, ' ').replace(/&nbsp;|\{\{nnbsp\}\}|[\u00a0\u202f]/g, ' ').replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').replace(/'{2,}/g, ''))

const SMALL = ['null', 'ein', 'zwei', 'drei', 'vier', 'funf', 'sechs', 'sieben', 'acht', 'neun', 'zehn', 'elf', 'zwolf']
const hasNumber = (text: string, n: string) => {
  const v = Number(n.replace(',', '.'))
  if (Number.isInteger(v) && v <= 12 && new RegExp(`\\b${SMALL[v]}`).test(text)) return true
  const forms = [n, String(v).replace('.', ','), v >= 1000 ? v.toLocaleString('de-DE') : n]
  return forms.some((f) => new RegExp(`(?<![\\d.,])${f.replace('.', '\\.')}(?![\\d]|[.,]\\d)`).test(text))
}
/** Namen und Zahlen eines Satzes, die der Artikel nicht kennt. Ein Wort gilt auch in anderer Endung als gefunden. */
export function lacking(claim: string, text: string): string[] {
  const words = [...claim.matchAll(/[\p{Lu}][\p{L}\p{M}'’.-]{3,}|\b(?:längst|höchst|größt|ältest|erst|einzig|steilst|tiefst|meistbefahren|berühmt)\p{L}*/gu)].map((m) => m[0].replace(/[.'’-]+$/, ''))
  const numbers = [...claim.matchAll(/\d+(?:,\d+)?/g)].map((m) => m[0])
  const stem = (x: string) => (x.length > 6 ? x.slice(0, x.length - 2) : x.length > 4 ? x.slice(0, x.length - 1) : x)
  // „Backsteinkathedrale“ gilt als belegt, wenn der Artikel Backstein und Kathedrale kennt
  const parts = (x: string) => Array.from({ length: Math.max(0, x.length - 8) }, (_, i) => i + 4).some((i) => text.includes(x.slice(0, i).replace(/s$/, '')) && new RegExp(`\\b${stem(x.slice(i))}`).test(text) && new RegExp(`\\b${x.slice(0, i).replace(/s$/, '')}`).test(text))
  const seen = (w: string) => plain(w).split(' ').filter((x) => x.length > 2).every((x) => text.includes(stem(x)) || (x.length > 8 && parts(x)))
  return [...new Set([...words.filter((w) => !seen(w)), ...numbers.filter((n) => !hasNumber(text, n))])]
}
/** Nennt der Artikel diese Länge? In Kilometern oder in Metern, auf 1,5 Prozent genau */
export function namesLength(text: string, km: number): boolean {
  for (const m of text.matchAll(/(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d+))?\s*(km|kilometer|m\b|meter)/g)) {
    const v = Number(m[1].replace(/\./g, '') + (m[2] ? `.${m[2]}` : '')) * (m[3].startsWith('k') ? 1 : 0.001)
    if (Math.abs(v - km) <= km * 0.015) return true
  }
  return false
}

async function articles(titles: string[]): Promise<Map<string, Page>> {
  const out = new Map<string, Page>()
  for (let i = 0; i < titles.length; i += 20) {
    const part = titles.slice(i, i + 20)
    const merged = new Map<string, Page>()
    const alias = new Map<string, string>()
    let more: Record<string, string> = {}
    for (let turn = 0; turn < 6; turn++) {
      const r = await load<Reply>(`https://de.wikipedia.org/w/api.php?${query({ action: 'query', format: 'json', formatversion: 2, redirects: 1, titles: part.join('|'), prop: 'revisions|coordinates|pageprops', rvprop: 'content', rvslots: 'main', colimit: 'max', ppprop: 'disambiguation', maxlag: 5, ...more })}`, { ttl: 60, timeout: 20_000 })
      for (const x of [...(r.query?.normalized ?? []), ...(r.query?.redirects ?? [])]) alias.set(x.from, x.to)
      for (const p of r.query?.pages ?? []) merged.set(p.title, { ...merged.get(p.title), ...p })
      if (!r.continue) break
      more = r.continue
    }
    const follow = (t: string) => { let x = t; for (let n = 0; n < 3 && alias.has(x); n++) x = alias.get(x)!; return x }
    for (const t of part) { const p = merged.get(follow(t)); if (p) out.set(t, p) }
  }
  return out
}

export async function proof(what: 'places' | 'marks', from: number, n: number): Promise<{ total: number; list: Proof[] }> {
  const all = what === 'places'
    ? PLACES.map((p) => ({ id: p.id, wiki: p.wiki, claim: p.why, tip: p.tip, at: [[p.at[1], p.at[0]]] as [number, number][], km: undefined, year: undefined }))
    : LANDMARKS.map((m) => ({ id: m.id, wiki: m.wiki, claim: m.note, tip: undefined, at: m.b ? [m.a, m.b] : [m.a], km: m.km, year: m.year }))
  const part = all.slice(from, from + n)
  const pages = await articles([...new Set(part.map((x) => x.wiki))])
  return {
    total: all.length,
    list: part.map((x): Proof => {
      const p = pages.get(x.wiki)
      const raw = p?.revisions?.[0]?.slots.main.content
      if (!p || p.missing || p.pageprops?.disambiguation !== undefined || !raw) return { id: x.id, wiki: x.wiki, lacks: ['Artikel'] }
      const text = bare(raw)
      const c = p.coordinates?.[0]
      return {
        id: x.id, wiki: x.wiki, found: p.title === x.wiki ? undefined : p.title, lacks: lacking([x.claim, x.tip].filter(Boolean).join(' ¶ '), text),
        ...(c ? { at: [c.lon, c.lat] as [number, number], off: Math.round(Math.min(...x.at.map((a) => distance(a, [c.lon, c.lat]))) * 10) / 10 } : {}),
        ...(x.km ? { km: namesLength(text, x.km) } : {}), ...(x.year ? { year: new RegExp(`\\b${x.year}\\b`).test(text) } : {}),
      }
    }),
  }
}
