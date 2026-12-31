import { createHash } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { account, MAX_DATA } from './account.ts'
import { report } from './crowd.ts'
import { pushApi } from './push.ts'
import { enqueue, lookup } from './watch.ts'
import { handle } from './api.ts'
import { type Shared, useShared } from './http.ts'

/** Vercel stellt jeder Anfrage einen Speicher bereit, den alle Instanzen einer Region teilen. */
interface RequestContext { get?(): { cache?: { get(key: string): Promise<unknown>; set(key: string, value: unknown, options: { ttl: number; name?: string }): Promise<void> } } | undefined }
const runtime = () => (globalThis as Record<symbol, RequestContext | undefined>)[Symbol.for('@vercel/request-context')]?.get?.()?.cache
const keyOf = (key: string) => `rm2-${createHash('sha256').update(key).digest('hex')}`
const store: Shared = {
  get: async (key) => runtime()?.get(keyOf(key)),
  set: async (key, value, options) => runtime()?.set(keyOf(key), value, { ...options, name: key.slice(0, 60) }),
}
if (process.env.VERCEL) useShared(store)

/** Damit ein Einzelner nicht die Abrufgrenzen für alle aufbraucht. */
const LIMIT = 150
const seen = new Map<string, { minute: number; n: number }>()
function tooMany(req: IncomingMessage, weight = 1): boolean {
  const who = String(req.headers['x-real-ip'] ?? req.socket.remoteAddress ?? '')
  const minute = Math.floor(Date.now() / 60_000)
  if (seen.size > 5000) seen.clear()
  const e = seen.get(who)
  if (!e || e.minute !== minute) {
    seen.set(who, { minute, n: weight })
    return false
  }
  return (e.n += weight) > LIMIT
}

async function body(req: IncomingMessage): Promise<unknown> {
  let text = ''
  for await (const part of req) {
    text += part
    if (text.length > MAX_DATA + 2000) return undefined
  }
  try { return JSON.parse(text) } catch { return undefined }
}

/** Einstieg für Vercel und den lokalen Server. */
export default async function (req: IncomingMessage, res: ServerResponse): Promise<void> {
  const door = req.method === 'POST' ? req.url?.match(/^\/api\/(konto|push|crowd)\/?(?:\?|$)/)?.[1] : undefined
  if (door) {
    const run = { konto: account, push: (x: unknown) => pushApi(x, lookup, enqueue), crowd: report }[door]!
    // Nur die eigene Seite darf hierher schreiben, denn fremde Seiten dürfen keinen JSON-Typ setzen
    const json = /^application\/json/.test(String(req.headers['content-type'] ?? ''))
    const out = tooMany(req, 4) ? { status: 429, body: { state: 'busy' } } : !json ? { status: 415, body: { state: 'bad' } } : await run(await body(req)).catch((e: unknown) => {
      console.error(`[${door}]`, e instanceof Error ? e.message : e)
      return { status: 502, body: { state: 'busy' } }
    })
    res.statusCode = out.status
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.setHeader('Cache-Control', 'no-store')
    res.end(JSON.stringify(out.body))
    return
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.statusCode = 405
    res.setHeader('Allow', 'GET')
    res.end()
    return
  }
  const url = new URL(req.url ?? '/', 'http://localhost')
  const demo = url.searchParams.get('demo') === '1'
  const out = !demo && tooMany(req)
    ? { status: 429, body: { error: 'busy', message: 'Zu viele Anfragen, bitte kurz warten' }, cache: 0 }
    : await handle(url, async () => (await import('./demo/motis.ts')).demo)
  res.statusCode = out.status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', out.cache ? `public, max-age=0, s-maxage=${out.cache}, stale-while-revalidate=${out.cache * 2}` : 'no-store')
  res.end(JSON.stringify(out.body))
}
