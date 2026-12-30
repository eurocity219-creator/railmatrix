import type { IncomingMessage, ServerResponse } from 'node:http'
import { handle } from './api.ts'

/** Einstieg für Vercel und den lokalen Server. */
export default async function (req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.statusCode = 405
    res.setHeader('Allow', 'GET')
    res.end()
    return
  }
  const url = new URL(req.url ?? '/', 'http://localhost')
  const out = await handle(url, async () => (await import('./demo/motis.ts')).demo)
  res.statusCode = out.status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', out.cache ? `public, max-age=0, s-maxage=${out.cache}, stale-while-revalidate=${out.cache * 2}` : 'no-store')
  res.end(JSON.stringify(out.body))
}
