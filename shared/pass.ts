/**
 * Was gilt mit Interrail oder Eurail? Reservierungspflicht nach Zuggattung und Betreiber.
 * Grundlage sind die allgemein bekannten Regeln der Bahnen. Die Fahrplandaten nennen sie nur selten.
 */
import type { Line, TripLeg } from './types.ts'

const has = (l: Line, r: RegExp) => r.test(l.operator ?? '') || r.test(l.name)
export function needsSeat(leg: Pick<TripLeg, 'line' | 'reservation'>): boolean {
  if (leg.reservation) return true
  const { line: l } = leg
  if (['bus', 'tram', 'subway', 'regional', 'suburban', 'ferry', 'cable'].includes(l.mode)) return false
  if (l.mode === 'night') return true
  if (/^(TGV|INOUI|EST|OUIGO|FR|FA|FB|AVE|AVLO|ALVIA|EUROMED|AVANT|EIP|EIC|TLK|SNÄLLTÅGET|X2|AP)$/i.test(l.category)) return true
  if (l.category === 'IC' && has(l, /trenitalia|pkp|comboios|\bcp\b|renfe/i)) return true
  if (l.category === 'EC' && has(l, /trenitalia/i)) return true
  if (has(l, /eurostar|italo|\bntv\b|renfe|snälltåget|regiojet|leo express|flixtrain/i)) return true
  return false
}
/** Unternehmen, die den Interrail-Pass im Allgemeinen nicht anerkennen */
export const outsidePass = (l: Line) => /\bitalo\b|\bntv\b|flixtrain|flixbus|\bavlo\b|\biryo\b|gepard/i.test(`${l.operator ?? ''} ${l.name}`)
