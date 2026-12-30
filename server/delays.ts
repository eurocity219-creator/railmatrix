/** Wertet einen Zuglauf aus: Wo entstand die Verspätung, wo wurde sie abgebaut? */
import type { Call, DelayStep, Moment } from '../shared/types.ts'

export const late = (m?: Moment): number | undefined =>
  m?.live && m.basis !== 'plan' ? Math.round((Date.parse(m.live) - Date.parse(m.plan)) / 60000) : undefined

const floor = (n?: number) => (n === undefined ? undefined : Math.max(0, n))

export function delaySteps(calls: Call[], now = 0): DelayStep[] {
  const steps: DelayStep[] = []
  let prev: { name: string; d: number } | undefined
  const push = (s: DelayStep) => {
    const last = steps.at(-1)
    // Kleine Schritte in gleicher Richtung auf benachbarten Abschnitten gehören zusammen
    if (last && !s.dwell && !last.dwell && last.ahead === s.ahead && last.to === s.from && Math.sign(last.minutes) === Math.sign(s.minutes) && Math.abs(last.minutes) < 4 && Math.abs(s.minutes) < 4) {
      last.to = s.to
      last.minutes += s.minutes
    } else steps.push(s)
  }
  for (const c of calls) {
    if (c.cancelled) continue
    // Zu früh da zu sein ist keine aufgeholte Verspätung
    const a = floor(late(c.arr))
    const d = floor(late(c.dep))
    // Hochgerechnete Werte sagen nichts darüber, wo etwas entstanden ist
    const ahead = (m: Moment) => (now && m.basis !== 'observed' && Date.parse(m.live!) > now ? { ahead: true } : {})
    const known = (m?: Moment) => m?.basis === 'observed' || m?.basis === 'predicted'
    if (a !== undefined && known(c.arr)) {
      if (prev && a !== prev.d) push({ from: prev.name, to: c.name, dwell: false, minutes: a - prev.d, ...ahead(c.arr!) })
      prev = { name: c.name, d: a }
    }
    if (d !== undefined && known(c.dep)) {
      if (!prev) {
        // Ohne Angabe davor wissen wir nur: irgendwo zwischen Start und hier
        if (d >= 1) push(c === calls[0] ? { from: c.name, to: c.name, dwell: true, minutes: d, ...ahead(c.dep!) } : { from: calls[0].name, to: c.name, dwell: false, minutes: d, ...ahead(c.dep!) })
      } else if (d !== prev.d) push(known(c.arr) || prev.name === c.name ? { from: c.name, to: c.name, dwell: true, minutes: d - prev.d, ...ahead(c.dep!) } : { from: prev.name, to: c.name, dwell: false, minutes: d - prev.d, ...ahead(c.dep!) })
      prev = { name: c.name, d }
    }
  }
  return steps.filter((s) => Math.abs(s.minutes) >= 2)
}

/** Verspätung, die für Reisende jetzt zählt: am nächsten Halt, sonst am letzten bekannten. */
export function currentDelay(calls: Call[], now = Date.now()): number | undefined {
  let last: number | undefined
  for (const c of calls) {
    for (const m of [c.arr, c.dep]) {
      const l = late(m)
      if (l === undefined || c.cancelled || (m === c.arr ? c.arrCancelled : c.depCancelled)) continue
      last = l
      if (Date.parse(m!.live!) >= now) return l
    }
  }
  return last
}
