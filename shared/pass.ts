/**
 * Was gilt mit Interrail oder Eurail, und wo braucht man einen Sitzplatz?
 * Zuerst zählen die geprüften Regeln der einzelnen Bahn, danach die Gattung. Die Fahrplandaten nennen die Pflicht nur selten.
 */
import { operatorInfo, type SeatRule } from './operators.ts'
import type { Line, TripLeg } from './types.ts'

const has = (l: Line, r: RegExp) => r.test(l.operator ?? '') || r.test(l.name)
function byKind(l: Line): boolean {
  if (['bus', 'tram', 'subway', 'regional', 'suburban', 'ferry', 'cable'].includes(l.mode)) return false
  if (l.mode === 'night') return true
  if (/^(TGV|INOUI|EST|OUIGO|FR|FA|FB|AVE|AVLO|ALVIA|EUROMED|AVANT|EIP|SNÄLLTÅGET|X2|AP)$/i.test(l.category)) return true
  if (l.category === 'IC' && has(l, /trenitalia|pkp|comboios|\bcp\b|renfe/i)) return true
  if (l.category === 'EC' && has(l, /trenitalia/i)) return true
  return has(l, /eurostar|italo|\bntv\b|iryo|renfe|snälltåget|regiojet|leo express|flixtrain/i)
}
/** `sure`: steht so in den Regeln der Bahn oder in den Fahrplandaten. Sonst ist es der übliche Fall bei dieser Gattung. */
export function seatRule(leg: Pick<TripLeg, 'line' | 'reservation'>): { rule: SeatRule; sure: boolean } {
  if (leg.reservation) return { rule: 'must', sure: true }
  const known = operatorInfo(leg.line)?.seat
  if (known && known !== 'unknown') return { rule: known, sure: true }
  if (byKind(leg.line)) return { rule: 'must', sure: false }
  if (['regional', 'suburban', 'tram', 'subway', 'bus'].includes(leg.line.mode)) return { rule: 'none', sure: false }
  return { rule: 'unknown', sure: false }
}
export const needsSeat = (leg: Pick<TripLeg, 'line' | 'reservation'>): boolean => seatRule(leg).rule === 'must'
/** Unternehmen, die den Interrail-Pass im Allgemeinen nicht anerkennen */
export const outsidePass = (l: Line) => /\bitalo\b|\bntv\b|flixtrain|flixbus|\bavlo\b|\biryo\b|\bouigo\b|gepard/i.test(`${l.operator ?? ''} ${l.name}`) || operatorInfo(l)?.pass === 'no'
export function passRule(leg: Pick<TripLeg, 'line' | 'reservation'>): 'ok' | 'fee' | 'no' | undefined {
  if (outsidePass(leg.line)) return 'no'
  const known = operatorInfo(leg.line)?.pass
  if (known === 'fee' || needsSeat(leg)) return 'fee'
  return known
}
