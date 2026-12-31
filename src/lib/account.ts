/** Konto auf diesem Gerät: Schlüssel, Verschlüsselung und Abgleich. */
import type { AccountReply } from '../../shared/types.ts'
import { type Ride, rides } from './ride.ts'
import { settings, store } from './store.ts'

export interface Account { key: string; name: string; rev: number; synced?: number; error?: 'offline' | 'gone' | 'busy' }
export const account = store<{ a?: Account }>('rm.account', {})
interface Payload { v: 1; name: string; rides: Ride[] }

// Ohne I, L, O und U, damit sich beim Abschreiben nichts verwechseln lässt
const ABC = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'
const bytes = new TextEncoder()
export function newKey(): string {
  const raw = crypto.getRandomValues(new Uint8Array(24))
  return group([...raw].map((b) => ABC[b & 31]).join(''))
}
const group = (s: string) => s.match(/.{1,4}/g)!.join('-')
export const tidyKey = (s: string): string | undefined => {
  const k = s.toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1')
  return k.length === 24 && [...k].every((c) => ABC.includes(c)) ? group(k) : undefined
}
async function secrets(key: string) {
  const base = await crypto.subtle.importKey('raw', bytes.encode(key), 'HKDF', false, ['deriveBits', 'deriveKey'])
  const hkdf = (info: string) => ({ name: 'HKDF', hash: 'SHA-256', salt: bytes.encode('railmatrix-konto-1'), info: bytes.encode(info) })
  const hex = async (info: string, bits: number) => [...new Uint8Array(await crypto.subtle.deriveBits(hkdf(info), base, bits))].map((b) => b.toString(16).padStart(2, '0')).join('')
  return { id: await hex('id', 128), auth: await hex('auth', 256), data: await crypto.subtle.deriveKey(hkdf('data'), base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']) }
}
const zip = async (b: BufferSource, how: 'pack' | 'unpack') => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(how === 'pack' ? new CompressionStream('gzip') : new DecompressionStream('gzip'))).arrayBuffer())
export async function seal(p: Payload, key: CryptoKey): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const box = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, await zip(bytes.encode(JSON.stringify(p)), 'pack')))
  let s = ''
  for (const b of [...iv, ...box]) s += String.fromCharCode(b)
  return btoa(s)
}
export async function open(data: string, key: CryptoKey): Promise<Payload> {
  const all = Uint8Array.from(atob(data), (c) => c.charCodeAt(0))
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: all.slice(0, 12) }, key, all.slice(12))
  return JSON.parse(new TextDecoder().decode(await zip(plain, 'unpack')))
}
/** Je Fahrt gilt der jüngere Stand, auch wenn das ein Löschen war. */
export function mergeRides(a: Ride[], b: Ride[]): Ride[] {
  const all = new Map(a.map((r) => [r.id, r]))
  for (const r of b) if (!all.has(r.id) || all.get(r.id)!.at < r.at) all.set(r.id, r)
  return [...all.values()].sort((x, y) => y.dep.localeCompare(x.dep))
}
async function post(body: object): Promise<AccountReply & { status: number }> {
  const r = await fetch('/api/konto', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  return { ...((await r.json().catch(() => ({ state: 'busy' }))) as AccountReply), status: r.status }
}
const real = () => rides.get().filter((r) => !r.demo)
const put = (list: Ride[]) => rides.set((old) => [...old.filter((r) => r.demo), ...list].sort((x, y) => y.dep.localeCompare(x.dep)))

let running: Promise<void> | undefined
let again = false
export function sync(): Promise<void> {
  if (running) {
    again = true
    return running
  }
  running = once().finally(() => {
    running = undefined
    if (again) {
      again = false
      void sync()
    }
  })
  return running
}
async function once() {
  const a = account.get().a
  if (!a || settings.get().demo) return
  const note = (x: Partial<Account>) => account.set((o) => (o.a?.key === a.key ? { a: { ...o.a, error: undefined, ...x } } : o))
  try {
    const s = await secrets(a.key)
    let rev = a.rev
    for (let i = 0; i < 4; i++) {
      const now = await post({ op: 'load', id: s.id, auth: s.auth })
      if (now.state === 'none') return note({ error: 'gone' })
      if (now.state !== 'ok' || !now.data) return note({ error: 'busy' })
      const theirs = await open(now.data, s.data)
      rev = now.rev!
      const merged = mergeRides(real(), theirs.rides)
      if (JSON.stringify(merged) !== JSON.stringify(real())) put(merged)
      if (JSON.stringify(mergeRides(theirs.rides, merged)) === JSON.stringify(mergeRides(theirs.rides, []))) return note({ rev, name: theirs.name, synced: Date.now() })
      const saved = await post({ op: 'save', id: s.id, auth: s.auth, rev, data: await seal({ v: 1, name: theirs.name, rides: merged }, s.data) })
      if (saved.state === 'ok') return note({ rev: saved.rev!, name: theirs.name, synced: Date.now() })
      if (saved.state !== 'newer') return note({ error: 'busy' })
    }
    note({ error: 'busy' })
  } catch {
    note({ error: navigator.onLine === false ? 'offline' : 'busy' })
  }
}
export async function create(name: string): Promise<Account | undefined> {
  const key = newKey()
  const s = await secrets(key)
  const r = await post({ op: 'save', id: s.id, auth: s.auth, rev: 0, data: await seal({ v: 1, name, rides: real() }, s.data) }).catch(() => undefined)
  if (r?.state !== 'ok') return undefined
  const a: Account = { key, name, rev: r.rev!, synced: Date.now() }
  account.set({ a })
  return a
}
export async function login(input: string): Promise<'ok' | 'none' | 'busy' | 'bad'> {
  const key = tidyKey(input)
  if (!key) return 'bad'
  try {
    const s = await secrets(key)
    const r = await post({ op: 'load', id: s.id, auth: s.auth })
    if (r.state === 'none') return 'none'
    if (r.state !== 'ok' || !r.data) return 'busy'
    const p = await open(r.data, s.data)
    put(mergeRides(real(), p.rides))
    account.set({ a: { key, name: p.name, rev: r.rev!, synced: Date.now() } })
    void sync()
    return 'ok'
  } catch { return 'busy' }
}
export async function remove(): Promise<boolean> {
  const a = account.get().a
  if (!a) return true
  const s = await secrets(a.key)
  const r = await post({ op: 'delete', id: s.id, auth: s.auth }).catch(() => undefined)
  if (r?.state !== 'ok' && r?.state !== 'none') return false
  account.set({ a: undefined })
  return true
}
/** Gleicht beim Start, beim Zurückkommen und kurz nach jeder Änderung ab. */
export function keepSynced() {
  let timer = 0
  let seen = rides.get()
  rides.subscribe(() => {
    if (rides.get() === seen) return
    seen = rides.get()
    window.clearTimeout(timer)
    timer = window.setTimeout(() => void sync(), 2500)
  })
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && void sync())
  window.addEventListener('online', () => void sync())
  void sync()
}
