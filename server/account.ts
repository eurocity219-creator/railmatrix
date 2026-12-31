/**
 * Konto ohne E-Mail und ohne Passwort. Das Gerät verschlüsselt das Reisetagebuch selbst.
 * Der Server kennt nur eine zufällige Kennung und einen Geheimtext, den er nicht lesen kann.
 */
import { createHash, randomUUID, timingSafeEqual } from 'node:crypto'
import type { AccountReply } from '../shared/types.ts'

export interface Doc { v: 1; auth: string; rev: number; data: string; at: string }
export interface Vault { read(id: string): Promise<Doc | undefined>; write(id: string, doc: Doc): Promise<void>; remove(id: string): Promise<void> }

const path = (id: string) => `konto/${id}.json`
/** Privater Speicher auf Vercel, nur für diese Funktion lesbar */
const blob: Vault = {
  async read(id) {
    const { get } = await import('@vercel/blob')
    const r = await get(path(id), { access: 'private', useCache: false })
    return r?.statusCode === 200 ? ((await new Response(r.stream).json()) as Doc) : undefined
  },
  async write(id, doc) {
    const { put } = await import('@vercel/blob')
    await put(path(id), JSON.stringify(doc), { access: 'private', allowOverwrite: true, addRandomSuffix: false, contentType: 'application/json', cacheControlMaxAge: 60 })
  },
  async remove(id) {
    const { del } = await import('@vercel/blob')
    await del(path(id))
  },
}
/** Lokal und in Tests genügt der Arbeitsspeicher */
export function memoryVault(): Vault {
  const m = new Map<string, Doc>()
  return { read: async (id) => m.get(id), write: async (id, doc) => void m.set(id, doc), remove: async (id) => void m.delete(id) }
}
const local = memoryVault()
const vault = () => (process.env.VERCEL ? blob : local)

/** Prüft den Speicher mit einem Eintrag, der sofort wieder verschwindet. Echte Konten bleiben unberührt. */
export async function vaultCheck(v: Vault = vault()): Promise<{ ok: boolean; ms: number }> {
  const start = Date.now()
  const id = `probe-${randomUUID()}`
  const doc: Doc = { v: 1, auth: '', rev: 1, data: 'probe', at: new Date().toISOString().slice(0, 10) }
  try {
    await v.write(id, doc)
    const first = await v.read(id)
    await v.write(id, { ...doc, rev: 2 })
    const second = await v.read(id)
    return { ok: first?.data === 'probe' && first.rev === 1 && second?.rev === 2, ms: Date.now() - start }
  } catch (e) {
    console.error('[konto] Speicher', e instanceof Error ? e.message : e)
    return { ok: false, ms: Date.now() - start }
  } finally {
    await v.remove(id).catch(() => undefined)
  }
}

const hash = (s: string) => createHash('sha256').update(s).digest('hex')
const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b))
export const MAX_DATA = 1_500_000

export async function account(input: unknown, v: Vault = vault()): Promise<{ status: number; body: AccountReply }> {
  const q = (input ?? {}) as { op?: string; id?: string; auth?: string; rev?: number; data?: string }
  if (!/^[0-9a-f]{32}$/.test(q.id ?? '') || !/^[0-9a-f]{64}$/.test(q.auth ?? '')) return { status: 400, body: { state: 'bad' } }
  const doc = await v.read(q.id!)
  // Ein falscher Schlüssel und ein fehlendes Konto sehen gleich aus
  const mine = !!doc && same(doc.auth, hash(q.auth!))
  switch (q.op) {
    case 'load': return mine ? { status: 200, body: { state: 'ok', rev: doc.rev, data: doc.data } } : { status: 404, body: { state: 'none' } }
    case 'save': {
      if (typeof q.data !== 'string' || q.data.length > MAX_DATA || !/^[A-Za-z0-9+/=]+$/.test(q.data)) return { status: 400, body: { state: 'bad' } }
      if (doc && !mine) return { status: 404, body: { state: 'none' } }
      // Ein anderes Gerät war schneller: Das Gerät führt zusammen und versucht es noch einmal
      if ((doc?.rev ?? 0) !== (q.rev ?? 0)) return doc ? { status: 409, body: { state: 'newer', rev: doc.rev, data: doc.data } } : { status: 404, body: { state: 'none' } }
      const rev = (doc?.rev ?? 0) + 1
      await v.write(q.id!, { v: 1, auth: hash(q.auth!), rev, data: q.data, at: new Date().toISOString().slice(0, 10) })
      return { status: 200, body: { state: 'ok', rev } }
    }
    case 'delete': {
      if (!mine) return { status: 404, body: { state: 'none' } }
      await v.remove(q.id!)
      return { status: 200, body: { state: 'ok', rev: 0 } }
    }
    default: return { status: 400, body: { state: 'bad' } }
  }
}
