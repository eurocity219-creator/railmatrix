/** Zerlegt eine Verbindung an gewählten Halten in Tickets und beurteilt jedes davon. */
import type { Call, Journey, TripLeg } from '../../shared/types.ts'
import { hop, type PassId } from './passes.ts'
import { type Rule, ruleFor } from './rules.ts'

export interface Stop { key: string; call: Call; leg: number; at: string; /** Hier wechselt man ohnehin den Zug */ change: boolean; border: boolean; hub: boolean }
export interface Ticket { from: Call; to: Call; dep: string; arr: string; trains: string[]; countries: string[]; /** Beginnt mitten in einem Zug, in dem man schon sitzt */ seated: boolean; verdicts: { country: string; rule: Rule }[]; /** Diese Karte deckt das ganze Stück ab */ pass?: PassId }

export const rides = (j: Journey) => j.legs.filter((l): l is TripLeg => l.type === 'trip')
const best = (m?: { plan: string; live?: string }) => m?.live ?? m?.plan ?? ''

/** Alle Halte, an denen sich die Fahrt teilen lässt, in Fahrtrichtung */
export function stopsOf(j: Journey): Stop[] {
  const legs = rides(j)
  const out: Stop[] = []
  legs.forEach((l, li) => {
    // Betriebshalte ohne Ein- und Ausstieg zählen nicht. Liegt die Grenze dort, ist der nächste echte Halt der Grenzhalt.
    const real = (c: Call) => !c.cancelled && !c.noBoard && !c.noAlight
    l.calls.forEach((c, i) => {
      const last = i === l.calls.length - 1
      if (i === 0 || (last && li === legs.length - 1) || c.cancelled) return
      if (!last && (c.noBoard || c.noAlight)) return
      const next = l.calls.slice(i + 1).find((x, n, rest) => real(x) || n === rest.length - 1)
      const prev = l.calls.slice(0, i).reverse().find((x, n, rest) => real(x) || n === rest.length - 1)
      out.push({
        key: `${li}.${i}`, call: c, leg: li, at: best(c.arr ?? c.dep), change: last,
        border: (!!next?.country && !!c.country && next.country !== c.country) || (!!prev?.country && !!c.country && prev.country !== c.country),
        hub: /\b(hbf|hb|hl\.|centrale?|centraal|keleti|centralna|c\b)/i.test(c.name),
      })
    })
  })
  return out
}
/** Die aussichtsreichsten Stellen: Umstiege, dann Grenzen, dann große Bahnhöfe */
export const promising = (list: Stop[]) => list.filter((s) => s.change || s.border || s.hub)

export function split(j: Journey, cuts: string[], passes: PassId[] = []): Ticket[] {
  const legs = rides(j)
  const marks = stopsOf(j).filter((s) => cuts.includes(s.key))
  const out: Ticket[] = []
  let start = { leg: 0, i: 0 }
  const close = (end: { leg: number; i: number }) => {
    const parts = legs.slice(start.leg, end.leg + 1).map((l, n) => ({ l, calls: l.calls.slice(n === 0 ? start.i : 0, start.leg + n === end.leg ? end.i + 1 : undefined) })).filter((p) => p.calls.length > 1)
    const from = parts[0].calls[0]
    const to = parts.at(-1)!.calls.at(-1)!
    const countries = [...new Set(parts.flatMap((p) => p.calls.map((c) => c.country)).filter((c): c is string => !!c))]
    const seated = start.i > 0
    const stays = marks.some((m) => m.leg === end.leg && !m.change && `${end.leg}.${end.i}` === m.key)
    const hops = parts.flatMap((p) => p.calls.slice(1).map((c, i) => hop(p.calls[i], c, p.l.line, passes)))
    const pass = hops.every((h) => h.cover === 'free') ? hops[0]?.pass : undefined
    const verdicts: Ticket['verdicts'] = []
    // Heikel ist ein reines Inlandsticket in einem Zug, der über die Grenze fährt und in dem man sitzen bleibt
    if (!pass) for (const p of parts) {
      const own = [...new Set(p.calls.map((c) => c.country).filter(Boolean))]
      const whole = new Set(p.l.calls.map((c) => c.country).filter(Boolean))
      const cut = (seated && p === parts[0]) || (stays && p === parts.at(-1))
      if (!cut) continue
      const country = own.length === 1 ? own[0]! : undefined
      if (country && whole.size > 1) verdicts.push({ country, rule: ruleFor(country) })
      // Reicht das Ticket über mehrere Länder, zählt nur das Land, in dem getrennt wird
      else for (const c of own) if ([seated && p === parts[0] ? from.country : '', stays && p === parts.at(-1) ? to.country : ''].includes(c) && !verdicts.some((v) => v.country === c)) verdicts.push({ country: c!, rule: c === 'HU' ? { ...ruleFor(undefined), short: 'Internationales Ticket nötig', text: 'Für diesen Abschnitt brauchst du ein internationales Ticket, kein ungarisches Inlandsticket.' } : ruleFor(c) })
    }
    out.push({ from, to, dep: best(from.dep ?? from.arr), arr: best(to.arr ?? to.dep), trains: parts.map((p) => p.l.line.name), countries, seated, verdicts, pass })
  }
  for (const m of marks) {
    const [leg, i] = m.key.split('.').map(Number)
    close({ leg, i })
    start = m.change ? { leg: leg + 1, i: 0 } : { leg, i }
  }
  close({ leg: legs.length - 1, i: legs.at(-1)!.calls.length - 1 })
  return out
}
/** Gattungen, die es nur im grenzüberschreitenden Verkehr gibt oder für die eigene internationale Tarife gelten */
const ABROAD = /^(rjx?|railjet|xpress|ece?|ene?|euronight|nj|nightjet|ice|tgv|est|eurostar|wb|westbahn|es|d)$/i
/**
 * Fährt der Zug sicher nur im Inland? `undefined` heißt: nicht sicher.
 * Die Länder im Zuglauf reichen nicht. Manche Datensätze schneiden Züge an der Grenze ab, dann sieht ein RJX aus Wien wie ein ungarischer Zug aus.
 * @param gates Namen der Halte an der Grenze. Ein Fernzug, der dort beginnt oder endet, kann abgeschnitten sein.
 */
export function inland(run: Pick<TripLeg, 'line' | 'calls'>, gates: string[] = []): boolean | undefined {
  const { category, name, mode } = run.line
  if (ABROAD.test(category) || ABROAD.test(name.split(' ')[0])) return false
  const lands = run.calls.map((c) => c.country)
  if (new Set(lands.filter(Boolean)).size > 1) return false
  if (!lands.length || lands.some((c) => !c)) return undefined
  if (mode === 'regional' || mode === 'suburban') return true
  return [run.calls[0], run.calls.at(-1)!].some((c) => gates.includes(c.name)) ? undefined : true
}
export const worst = (t: Ticket[]) => {
  const all = t.flatMap((x) => x.verdicts.map((v) => v.rule.verdict))
  return all.includes('no') ? 'no' : all.includes('unknown') ? 'unknown' : all.includes('maybe') ? 'maybe' : all.length ? 'yes' : 'free'
}
