/**
 * Netzkarten: Welchen Teil der Fahrt deckt deine Karte schon ab, und was fehlt noch?
 * Jede Aussage hat eine Quelle, die am angegebenen Tag gelesen wurde.
 */
import type { Call, Journey, TripLeg } from '../../shared/types.ts'

export type PassId = 'klima' | 'dticket' | 'ga'
export interface Source { name: string; url: string }
export interface Tip { text: string; source: Source }
export interface Pass {
  id: PassId; name: string; country: string; text: string; source: Source
  /** Gilt nur in Nahverkehrszügen */
  regional?: boolean
  /** Lage der Bahnhöfe im Ausland, bis zu denen die Karte noch gilt. Namen taugen nicht: Buchs SG heißt in manchen Daten nur Buchs. */
  gates: [number, number][]
  /** Was zum Weiterfahren ins jeweilige Land passt */
  tips: Record<string, Tip>
}
/** Ein Angebot, das genau für Inhaber einer Karte gemacht ist */
export interface Offer { pass: PassId; country: string; name: string; second: number; first: number; text: string; shop: Source; how: Source; source: Source; fits(gap: Gap, j: Journey): boolean }

export const CHECKED = '31.12.2026'
const KLIMA_FAQ: Source = { name: 'klimaticket.at, häufige Fragen', url: 'https://www.klimaticket.at/' }
export const PASSES: Pass[] = [
  {
    id: 'klima', name: 'KlimaTicket Ö', country: 'AT',
    text: 'Gilt in ganz Österreich, dazu bis Buchs SG, St. Margrethen, Lindau-Reutin, Passau, Simbach, Tarvisio Boscoverde, San Candido, Brenner und Sopron.',
    gates: [[47.169, 9.4785], [47.4532, 9.6383], [47.5525, 9.7029], [48.5738, 13.4491], [48.263, 13.0231], [46.5065, 13.6074], [46.7345, 12.2788], [47.0023, 11.5054], [47.6783, 16.5869]],
    source: { name: 'KlimaTicket Ö, AGB ab 1. Jänner 2026, Punkt 4.3 und Anhang 1', url: 'https://www.klimaticket.at/agb/klimaticket-oe/' },
    tips: {
      CZ: { text: 'Die ČD beschreibt das selbst: Das KlimaTicket gilt bis zur Staatsgrenze und lässt sich dort mit einem ČD-Ticket verbinden. Kauf es ab dem Grenzpunkt, nicht erst ab dem ersten tschechischen Bahnhof.', source: { name: 'ČD, Tarif TPPM, Punkt 139, Fassung ab 14. Dezember 2025', url: 'https://www.cd.cz/assets/info/cim-se-ridime/tppm_zmena4_final.pdf' } },
      IT: { text: 'Gib im ÖBB-Shop einmal Brenner oder Tarvisio als Start ein. Ab dort ist das Ticket oft billiger als ab deinem Bahnhof.', source: KLIMA_FAQ },
      SI: { text: 'Gib im ÖBB-Shop einmal Spielfeld-Straß als Start ein. Ab dort ist das Ticket oft billiger als ab deinem Bahnhof.', source: KLIMA_FAQ },
      DE: { text: 'Gib im Shop dein KlimaTicket als Ermäßigung an. Ab Salzburg, Kufstein oder Passau zu buchen ist nach Deutschland meist nicht billiger.', source: KLIMA_FAQ },
      '*': { text: 'Gib im Shop dein KlimaTicket als Ermäßigung an. Dann zahlst du nur den Teil im Ausland.', source: KLIMA_FAQ },
    },
  },
  {
    id: 'dticket', name: 'Deutschland-Ticket', country: 'DE', regional: true,
    text: 'Gilt in ganz Deutschland im Nahverkehr, dazu bis Salzburg, Kufstein und Schaffhausen. Nicht in ICE, IC, EC und RJ, von wenigen freigegebenen Abschnitten abgesehen.',
    gates: [[47.813, 13.0457], [47.5838, 12.166], [47.6983, 8.6328]],
    source: { name: 'bahn.de, Nutzung des Deutschland-Tickets', url: 'https://www.bahn.de/bahnbusiness/faq/gk/angebot/zeitkarten/deutschland-ticket/nutzung' },
    tips: {
      DE: { text: 'In diesem Zug gilt das Deutschland-Ticket nicht, im Nahverkehr schon. Mischst du beides, schalte auf bahn.de „Alle Reisenden besitzen ein Deutschland-Ticket“ ein, dann kaufst du nur den Teil im Fernverkehr.', source: { name: 'bahn.de, Fragen zum Deutschland-Ticket', url: 'https://www.bahn.de/bahnbusiness/faq/gk/angebot/zeitkarten/deutschland-ticket' } },
    },
  },
  {
    id: 'ga', name: 'GA', country: 'CH',
    text: 'Gilt in den Zügen der SBB und der meisten anderen Bahnen in der Schweiz, dazu durch den Simplon bis Domodossola.',
    gates: [[46.1154, 8.2965]],
    source: { name: 'SBB, Fragen und Antworten zum GA', url: 'https://www.sbb.ch/de/abos-billette/abonnemente/ga/ga-im-ueberblick/fragen-antworten-ga.html' },
    tips: {
      '*': { text: 'Gib beim Kauf dein GA an. Bei Fahrten ins Ausland senkt es in der Regel den Preis für den Schweizer Teil.', source: { name: 'SBB, GA-Vorteile', url: 'https://www.sbb.ch/de/billette-angebote/abos/ga/ga-preise/ga-vorteile.html' } },
    },
  },
]
export const passOf = (id: PassId) => PASSES.find((p) => p.id === id)!

export const OFFERS: Offer[] = [
  {
    pass: 'klima', country: 'HU', name: 'START KlimaTicket Mix', second: 20, first: 30,
    text: 'Fixpreis der MÁV für die ganze Strecke in Ungarn, egal wie weit. Gilt nur zusammen mit einem gültigen KlimaTicket und nur über Hegyeshalom, einen Tag lang und ohne Bindung an einen bestimmten Zug. Ein Sitzplatz ist nicht dabei. Laut MÁV reicht auch das KlimaTicket eines Bundeslands, es muss dann bis zur Grenze gelten. Damit ist die Fahrt im durchgehenden Zug sauber abgedeckt.',
    shop: { name: 'MÁV-Shop', url: 'https://jegy.mav.hu/' },
    how: { name: 'So kaufst du es', url: 'https://www.mavcsoport.hu/en/mav-szemelyszallitas/domestic-travels/travelling-hungary-discount-card' },
    source: { name: 'MÁV, Sammlung der Abkommen 2025/26, Österreich Nr. 3', url: 'https://www.mavcsoport.hu/sites/default/files/upload/page/ktgy_2025-26_honlapra_5._modositas.pdf' },
    // Über Sopron oder Szombathely gilt das Angebot nicht
    fits: (gap, j) => gap.lands.every((l) => l === 'HU' || l === 'AT') && /^(hegyeshalom|mosonmagyar|gy[őo]r|tatab|budapest)/i.test(borderStop(j, 'AT', 'HU') ?? ''),
  },
]

const rides = (j: Journey) => j.legs.filter((l): l is TripLeg => l.type === 'trip')
const near = (c: Call, list: [number, number][]) => list.some(([a, b]) => Math.hypot((c.lat - a) * 111.3, (c.lon - b) * 111.3 * Math.cos((a * Math.PI) / 180)) < 0.9)
const LOCAL = new Set(['regional', 'regionalfast', 'suburban', 'subway', 'tram', 'bus', 'ferry'])
/** Name des ersten Halts hinter der Grenze zwischen zwei Ländern, egal in welche Richtung */
function borderStop(j: Journey, home: string, abroad: string): string | undefined {
  for (const l of rides(j)) for (let i = 1; i < l.calls.length; i++) {
    const [a, b] = [l.calls[i - 1], l.calls[i]]
    if (a.country === home && b.country === abroad) return b.name
    if (a.country === abroad && b.country === home) return a.name
  }
  // Umstieg genau am Grenzbahnhof
  return rides(j).flatMap((l) => l.calls).find((c) => c.country === abroad)?.name
}
/** free: ganz abgedeckt. border: bis zur Grenze zwischen den beiden Halten. pay: nicht abgedeckt */
export type Cover = 'free' | 'border' | 'pay'
export function hop(a: Call, b: Call, line: Pick<TripLeg['line'], 'mode'>, ids: PassId[]): { cover: Cover; pass?: PassId; /** Die Karte gilt hier, aber nicht in diesem Zug */ train?: PassId } {
  let border: PassId | undefined
  let train: PassId | undefined
  for (const id of ids) {
    const p = passOf(id)
    const inside = (c: Call) => c.country === p.country
    const at = (c: Call) => inside(c) || near(c, p.gates)
    const both = at(a) && at(b) && (inside(a) || inside(b))
    const one = inside(a) || inside(b)
    if (!both && !one) continue
    if (p.regional && !LOCAL.has(line.mode)) { train = id; continue }
    if (both) return { cover: 'free', pass: id }
    border = id
  }
  return border ? { cover: 'border', pass: border, train } : { cover: 'pay', train }
}
export interface Gap {
  from: Call; to: Call
  /** Bis hierher oder ab hier gilt die Karte. Dein Ticket braucht nur das Stück ab oder bis zur Grenze. */
  fromBorder: boolean; toBorder: boolean
  lands: string[]; trains: string[]; at: string
  /** Mit einem Nahverkehrszug wäre dieser Teil abgedeckt */
  train?: PassId
}
export interface Part { cover: Cover; minutes: number; /** Bei border: Der abgedeckte Teil liegt hinter der Grenze */ after?: boolean }
const time = (c: Call, dir: 'arr' | 'dep') => { const m = c[dir] ?? c.dep ?? c.arr; return m?.live ?? m?.plan ?? '' }

/** Was fehlt noch, wenn deine Karten alles abdecken, was sie können? */
export function gaps(j: Journey, ids: PassId[]): { gaps: Gap[]; parts: Part[]; free: boolean; used: PassId[] } {
  const out: Gap[] = []
  const parts: Part[] = []
  const used = new Set<PassId>()
  let open: Gap | undefined
  for (const l of rides(j)) for (let i = 1; i < l.calls.length; i++) {
    const [a, b] = [l.calls[i - 1], l.calls[i]]
    const h = hop(a, b, l.line, ids)
    if (h.pass) used.add(h.pass)
    const home = h.pass ? passOf(h.pass).country : undefined
    parts.push({ cover: h.cover, minutes: Math.max(1, (Date.parse(time(b, 'arr')) - Date.parse(time(a, 'dep'))) / 60_000 || 1), ...(h.cover === 'border' && b.country === home ? { after: true } : {}) })
    if (h.cover === 'free') { open = undefined; continue }
    if (!open) out.push(open = { from: a, to: b, fromBorder: h.cover === 'border' && a.country === home, toBorder: false, lands: [], trains: [], at: time(a, 'dep') })
    open.to = b
    open.toBorder = h.cover === 'border' && b.country === home
    open.train ??= h.train
    for (const c of [a, b]) if (c.country && !(h.cover === 'border' && c.country === home) && !open.lands.includes(c.country)) open.lands.push(c.country)
    if (!open.trains.includes(l.line.name)) open.trains.push(l.line.name)
    // Hinter der Grenze gilt die Karte wieder, hier endet die Lücke
    if (open.toBorder) open = undefined
  }
  return { gaps: out, parts, free: !out.length, used: [...used] }
}
export const offerFor = (gap: Gap, j: Journey, ids: PassId[]) => OFFERS.find((o) => ids.includes(o.pass) && gap.lands.includes(o.country) && o.fits(gap, j))
/** Der passendste Rat für eine Lücke */
export function tipFor(gap: Gap, used: PassId[]): Tip | undefined {
  if (gap.train) return passOf(gap.train).tips.DE
  for (const id of used) for (const land of [...gap.lands, '*']) if (passOf(id).tips[land]) return passOf(id).tips[land]
  return undefined
}
