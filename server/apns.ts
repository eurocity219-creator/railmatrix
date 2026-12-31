/**
 * Aktualisiert die Live Activity der späteren iPhone-App, auch wenn die App zu ist.
 * Ruht, bis bei Vercel die vier APNS-Werte aus dem Apple-Konto liegen.
 */
import { createPrivateKey, sign } from 'node:crypto'
import { connect } from 'node:http2'
import type { LiveCard } from '../shared/live.ts'

const env = () => ({ key: process.env.APNS_KEY?.replace(/\\n/g, '\n'), id: process.env.APNS_KEY_ID, team: process.env.APNS_TEAM_ID, topic: process.env.APNS_TOPIC, host: process.env.APNS_HOST ?? 'https://api.push.apple.com' })
export const apnsReady = () => { const e = env(); return !!(e.key && e.id && e.team && e.topic) }

/** ActivityKit liest Zeiten als Sekunden seit dem 1.1.2001 */
const apple = (t?: string) => (t ? Date.parse(t) / 1000 - 978_307_200 : undefined)
export function activityPayload(card: LiveCard, now: number, alert?: { title: string; body: string }) {
  const over = card.phase === 'done' || card.phase === 'cancelled'
  const { depPlan, dep, arrPlan, arr, nextAt, updatedAt, ...rest } = card
  const state = { card: { ...rest, depPlan: apple(depPlan), dep: apple(dep), arrPlan: apple(arrPlan), arr: apple(arr), nextAt: apple(nextAt), updatedAt: apple(updatedAt) } }
  const s = Math.floor(now / 1000)
  return { aps: { timestamp: s, event: over ? 'end' : 'update', 'content-state': state, 'stale-date': s + 900, ...(over ? { 'dismissal-date': s + 900 } : {}), ...(alert ? { alert: { ...alert, sound: 'default' } } : {}) } }
}

let token: { at: number; jwt: string } | undefined
function jwt(now = Date.now()): string {
  // Apple will denselben Ausweis 20 bis 60 Minuten lang sehen
  if (token && now - token.at < 40 * 60_000) return token.jwt
  const { key, id, team } = env()
  const part = (x: object) => Buffer.from(JSON.stringify(x)).toString('base64url')
  const head = `${part({ alg: 'ES256', kid: id })}.${part({ iss: team, iat: Math.floor(now / 1000) })}`
  token = { at: now, jwt: `${head}.${sign('sha256', Buffer.from(head), { key: createPrivateKey(key!), dsaEncoding: 'ieee-p1363' }).toString('base64url')}` }
  return token.jwt
}
export function sendActivity(device: string, card: LiveCard, alert?: { title: string; body: string }): Promise<'ok' | 'gone' | 'fail'> {
  if (!apnsReady()) return Promise.resolve('fail')
  const { topic, host } = env()
  return new Promise((done) => {
    const c = connect(host)
    const end = (r: 'ok' | 'gone' | 'fail') => { c.close(); done(r) }
    c.on('error', () => done('fail'))
    const r = c.request({ ':method': 'POST', ':path': `/3/device/${device}`, authorization: `bearer ${jwt()}`, 'apns-topic': `${topic}.push-type.liveactivity`, 'apns-push-type': 'liveactivity', 'apns-priority': alert ? '10' : '5' })
    r.setTimeout(8000, () => { r.close(); end('fail') })
    r.on('response', (h) => end(h[':status'] === 200 ? 'ok' : h[':status'] === 410 || h[':status'] === 400 ? 'gone' : 'fail'))
    r.on('error', () => done('fail'))
    r.end(JSON.stringify(activityPayload(card, Date.now(), alert)))
  })
}
