/**
 * Wie voll ist es bei dir? Meldungen von Leuten im Zug, ohne Namen und ohne Kennung.
 * Das hilft dort am meisten, wo die Bahn ihre Zahlen nicht hergibt.
 */
import { createHash } from 'node:crypto'
import type { Crowd, CrowdReport } from '../shared/types.ts'
import { memoryShelf, type Shelf } from './push.ts'

const local = memoryShelf()
let cloud: Shelf | undefined
async function shelf(): Promise<Shelf> {
  if (!process.env.VERCEL) return local
  const { get, put } = await import('@vercel/blob')
  return (cloud ??= {
    async read(key) { const r = await get(key, { access: 'private', useCache: false }); return r?.statusCode === 200 ? await new Response(r.stream).json() : undefined },
    async write(key, value) { await put(key, JSON.stringify(value), { access: 'private', allowOverwrite: true, addRandomSuffix: false, contentType: 'application/json', cacheControlMaxAge: 60 }) },
    async remove() { /* bleibt bis zum Aufräumen */ },
  })
}
const TRIP = /^\d{8}_.{3,280}$/
const keyOf = (trip: string) => `crowd/${trip.slice(0, 8)}/${createHash('sha256').update(trip).digest('hex').slice(0, 32)}.json`
const KEEP = 4 * 3600_000

/** Meldungen zu einer verständlichen Zahl zusammenfassen. Neue zählen mehr als alte. */
export function sumUp(list: CrowdReport[], now = Date.now()): Crowd {
  const fresh = list.filter((r) => now - Date.parse(r.at) < KEEP)
  const mean = (rs: CrowdReport[]) => {
    let [n, w] = [0, 0]
    for (const r of rs) if (r.level) { const k = 1 / (1 + (now - Date.parse(r.at)) / 1_800_000); n += r.level * k; w += k }
    return w ? Math.round(n / w) : undefined
  }
  // Bei Wagen und Ziel gewinnt, was mehr Leute sagen, bei Gleichstand das Neuere
  const vote = (xs: (string | undefined)[]) => { const m = new Map<string, number>(); for (const x of xs) if (x) m.set(x, (m.get(x) ?? 0) + 1); return [...m].sort((a, b) => b[1] - a[1])[0]?.[0] }
  const coaches = [...new Set(fresh.flatMap((r) => r.coach ?? []))].map((coach) => {
    const rs = fresh.filter((r) => r.coach === coach).reverse()
    return { coach, level: mean(rs), sector: vote(rs.map((r) => r.sector)), to: vote(rs.map((r) => r.to)), n: rs.length }
  }).sort((a, b) => a.coach.localeCompare(b.coach, undefined, { numeric: true }))
  return { count: fresh.length, level: mean(fresh), coaches, at: fresh.at(-1)?.at }
}
export async function crowdOf(trip: string): Promise<Crowd> {
  if (!TRIP.test(trip)) return { count: 0, coaches: [] }
  return sumUp((await (await shelf()).read<CrowdReport[]>(keyOf(trip)).catch(() => undefined)) ?? [])
}
export async function report(input: unknown, s?: Shelf, now = Date.now()): Promise<{ status: number; body: unknown }> {
  const q = (input ?? {}) as { trip?: string; level?: number; coach?: string; sector?: string; to?: string }
  const bad = { status: 400, body: { state: 'bad' } }
  if (typeof q.trip !== 'string' || !TRIP.test(q.trip)) return bad
  // Nur Fahrten von gestern bis morgen
  const day = Date.parse(`${q.trip.slice(0, 4)}-${q.trip.slice(4, 6)}-${q.trip.slice(6, 8)}T12:00:00Z`)
  if (!(Math.abs(day - now) < 2 * 86_400_000)) return bad
  const level = [1, 2, 3].includes(q.level as number) ? (q.level as 1 | 2 | 3) : undefined
  const coach = /^\d{1,4}$/.test(q.coach ?? '') ? q.coach : undefined
  const sector = /^[A-Ha-h]$/.test(q.sector ?? '') ? q.sector!.toUpperCase() : undefined
  // Kein freier Text: Das Ziel muss wie ein Bahnhofsname aussehen
  const to = /^[\p{L}][\p{L}\s.()/'-]{2,40}$/u.test(q.to ?? '') ? q.to : undefined
  if (!level && !(coach && (sector || to))) return bad
  const box = s ?? (await shelf())
  const old = (await box.read<CrowdReport[]>(keyOf(q.trip))) ?? []
  const next = [...old, { level, coach, sector, to, at: new Date(now).toISOString() }].slice(-60)
  await box.write(keyOf(q.trip), next)
  return { status: 200, body: sumUp(next, now) }
}
