/** Weckt den Prüfer für Benachrichtigungen. Auf Vercel über die Warteschlange, lokal passiert nichts. */
import type { IncomingMessage, ServerResponse } from 'node:http'
import { Queue } from '@vercel/queue'
import { insight } from './enrich/index.ts'
import { transitous } from './motis.ts'
import { type Enqueue, look, type Lookup, type Post } from './push.ts'

export const TOPIC = 'fahrten'
// Die Nachricht gehört zur Version, die sie verschickt hat. "follow" ist für dieses Projekt noch nicht freigeschaltet.
let queue: Queue | undefined
const line = () => (queue ??= new Queue({ routing: 'pin' }))
export const lookup: Lookup = async (id, lang) => (await insight(transitous, id, lang)).trip
export const enqueue: Enqueue = async (m, delay) => {
  if (!process.env.VERCEL) return
  await line().send(TOPIC, m, { delaySeconds: Math.min(delay, 6 * 86_400), retentionSeconds: Math.min(7 * 86_400, delay + 6 * 3600), idempotencyKey: `${m.id}-${m.round}` })
}
let handler: ((req: IncomingMessage, res: ServerResponse) => Promise<void>) | undefined
/** Einstieg der zweiten Funktion. Nur die Warteschlange darf sie aufrufen. */
export default function (req: IncomingMessage, res: ServerResponse): Promise<void> {
  handler ??= line().handleNodeCallback<Post>(async (m) => {
    console.log('[push]', await look(m, lookup, enqueue))
  }, { retry: (_, { deliveryCount }) => (deliveryCount > 5 ? { acknowledge: true } : { afterSeconds: 60 * deliveryCount }) }) as unknown as typeof handler
  return handler!(req, res)
}
