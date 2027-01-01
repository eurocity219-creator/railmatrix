/**
 * Welcher Zug fährt hier üblicherweise? Nur für Bild und Eckdaten.
 * Die Angabe ist typisch für die Gattung und keine Aussage über den Zug von heute.
 */
import type { Coach, Line } from './types.ts'

export type View = 'out' | 'second' | 'first' | 'business' | 'bistro' | 'bike' | 'family' | 'quiet' | 'couchette' | 'cabin'
export type Pics = Partial<Record<View, string>>
export interface Rolling { /** Artikel in der deutschen Wikipedia */ wiki: string; /** Fotos auf Wikimedia Commons: außen und innen */ pics?: Pics; name: string; cars?: number; kmh?: number; maker?: string; since?: number; /** Übliche Reihung, wo sie fest ist */ coaches?: Coach[] }
const c = (type: string, classes: number[], offers: string[] = []): Coach => ({ type, classes, offers })
/** Wagen 21 bis 27, Bereiche laut oebb.at: Familie 21, Ruhe 23 und 27 */
const RAILJET: Coach[] = [c('locomotive', []), ...[c('standard', [2], ['family']), c('standard', [2]), c('standard', [2], ['quiet']), c('standard', [2]), c('restaurant', [1]), c('standard', [1]), c('standard', [1], ['quiet'])].map((x, i) => ({ ...x, number: String(21 + i) }))]

interface Rule { op?: RegExp; cat?: RegExp; mode?: RegExp; land?: string[]; r: Rolling }
const RULES: Rule[] = [
  // Österreich
  { op: /westbahn/i, r: { wiki: 'Stadler KISS', pics: { out: 'Westbahn 501 043 Krauselklauseviadukt 2026-03-03.jpg', second: 'Westbahn 4110 Oberdeck 001.jpg' }, name: 'Stadler KISS der WESTbahn', kmh: 200, maker: 'Stadler' } },
  { op: /regiojet/i, r: { wiki: 'Regiojet', pics: { out: 'RegioJet class 193 Strečno.jpg' }, name: 'RegioJet' } },
  { op: /ÖBB|MÁV|ČD|České/i, cat: /^RJX?$/, r: { wiki: 'Railjet 1. Generation', pics: { out: 'RJ 596 near Pfarrwerfen, 13.12.2016.jpg', second: 'ÖBB railjet - Economy class (2nd class) (9370596353).jpg', first: 'Railjet first class.jpg', business: 'First Business Class ÖBB Railjet 52-60.jpg', bistro: 'Railjet upgrade restaurant.jpg', bike: 'Fahrradabteil ÖBB RJ 2016b.jpg' }, name: 'Railjet', cars: 7, kmh: 230, maker: 'Siemens', since: 2008, coaches: RAILJET } },
  { cat: /^NJ$/, r: { wiki: 'ÖBB Nightjet', pics: { out: 'Nightjet Wien Hbf.jpg', cabin: 'Mini cabins in ÖBB\'s new generation Nightjet sleeper train.jpg', couchette: 'New Nightjet Liegewagenabteil.jpg' }, name: 'Nightjet' } },
  { op: /ÖBB/, cat: /^(S|R|REX|CJX|RE)$/, r: { wiki: 'Siemens Desiro', pics: { out: 'ÖBB 4744 Desiro ML Cityjet na nádraží Attnang-Puchheim.jpg', second: 'ÖBB 4744 004 Innen 001.jpg', bike: 'Cityjet Mehrzweckbereich.jpg' }, name: 'Cityjet (Desiro ML)', cars: 3, kmh: 160, maker: 'Siemens', since: 2015 } },
  { op: /ÖBB/, cat: /^(IC|EC|D|IR|EN)$/, r: { wiki: 'Siemens EuroSprinter', pics: { out: 'ÖBB 1116 050 mit einem IC 815229.jpg' }, name: 'Taurus-Lokomotive', kmh: 230, maker: 'Siemens', since: 2000 } },
  // Deutschland
  { cat: /^ICE$/, r: { wiki: 'Intercity-Express', pics: { out: 'Wahnebergen- ICE 4.jpg', second: 'ICE 4, 2. Klasse.jpg', first: 'ICE 4, 1. Klasse.jpg', bistro: 'ICE 4 Restaurant.jpg', family: 'ICE 4 Kinderabteil.jpg', bike: 'ICE 4 -Radabteil- 2018 by-RaBoe 003.jpg' }, name: 'ICE' } },
  { cat: /^IC$/, land: ['DE'], r: { wiki: 'Intercity', pics: { out: 'Br 146 558 mit einem IC 2.jpg' }, name: 'Intercity 2' } },
  { op: /flix/i, r: { wiki: 'Flixtrain', name: 'FlixTrain' } },
  { op: /S-Bahn München/i, r: { wiki: 'DB-Baureihe 423', name: 'Baureihe 423', cars: 4, kmh: 140 } },
  { op: /S-Bahn Berlin/i, r: { wiki: 'DB-Baureihe 481', name: 'Baureihe 481' } },
  // Schweiz
  { op: /thurbo/i, r: { wiki: 'Stadler GTW', name: 'Stadler GTW' } },
  { op: /südostbahn/i, r: { wiki: 'Stadler Flirt', pics: { out: 'SOB RABe 526 105 Traverso in Kreuzlingen.jpg' }, name: 'Stadler FLIRT', maker: 'Stadler' } },
  { op: /rhätische/i, r: { wiki: 'Rhätische Bahn', pics: { out: 'RhB Capricorns 3122-3119 20241002E070.jpg' }, name: 'Rhätische Bahn' } },
  { op: /SBB/, cat: /^(EC|ECE)$/, r: { wiki: 'SBB RABe 501', pics: { out: 'SBB RABDe 501 029 in Zürich HB (2022).jpg', first: 'Giruno • Sitz und Steckdosen 1. Klasse • 1.jpg' }, name: 'Giruno (RABe 501)', cars: 11, kmh: 250, maker: 'Stadler', since: 2019 } },
  { op: /SBB/, cat: /^(IC|IR)$/, r: { wiki: 'SBB RABe 502', pics: { out: 'SBB RABDe 502 009.jpg', second: 'SBB 502 Second Class Interior.jpg' }, name: 'Fernverkehrs-Doppelstockzug', kmh: 200, maker: 'Bombardier', since: 2018 } },
  { op: /SBB/, cat: /^(S|R|RE)$/, r: { wiki: 'SBB RABe 511', name: 'Regio-Dosto (RABe 511)', maker: 'Stadler', kmh: 160 } },
  { op: /BLS/i, r: { wiki: 'Stadler KISS', pics: { out: 'BLS RABe 515 Mutz 018 Langenthal.jpg' }, name: 'MUTZ (RABe 515)', cars: 4, kmh: 160, maker: 'Stadler' } },
  // Italien
  { cat: /^FR$/, land: ['IT', 'FR'], r: { wiki: 'Frecciarossa', pics: { out: 'Frecciarossa 1000 Lambrate.jpg', business: 'Frecciarossa 1000 Business Class.jpg' }, name: 'Frecciarossa 1000', cars: 8, kmh: 300, since: 2015 } },
  { op: /italo|NTV/i, r: { wiki: 'Nuovo Trasporto Viaggiatori', pics: { out: 'Italo EVO Lambrate.jpg' }, name: 'Italo', kmh: 300 } },
  // Frankreich, Benelux, Großbritannien
  { op: /eurostar/i, r: { wiki: 'Eurostar', pics: { out: 'British Rail Class 374 (eurostar e320).jpg', first: 'E320 first class interior.jpg' }, name: 'Eurostar', kmh: 300 } },
  { cat: /^(TGV|OUIGO)$/, r: { wiki: 'TGV', pics: { out: 'Deux TGV à Paris-Lyon.jpg', second: 'TGV Duplex Tallon - 2nde classe - Salle haute (1).jpg', first: 'TGV Duplex Tallon - 1ère classe - Salle haute.jpg' }, name: 'TGV', kmh: 320 } },
  { op: /^NS\b/, cat: /^(IC|Intercity)$/i, r: { wiki: 'NS-Baureihe DD-IRM', name: 'NS VIRM' } },
  { op: /SNCB|NMBS/i, cat: /^IC$/, r: { wiki: 'Nationale Gesellschaft der Belgischen Eisenbahnen', pics: { out: 'IC 514 Ostende - Eupen, HLE 1880 "Jobs".jpg' }, name: 'NMBS/SNCB' } },
  // Spanien
  { op: /iryo/i, r: { wiki: 'Iryo', pics: { out: 'S109 de iryo realizando un trayecto Madrid-Málaga.jpg' }, name: 'iryo, Frecciarossa 1000', cars: 8, kmh: 310 } },
  { cat: /^AVE$/, r: { wiki: 'Alta Velocidad Española', pics: { out: 'RENFE Class 103 Vinaixa edit.jpg' }, name: 'AVE', kmh: 310 } },
  // Norden
  { op: /^SJ\b/, mode: /highspeed|longdistance/, r: { wiki: 'SJ X2', name: 'SJ X 2000', kmh: 200 } },
  { op: /^VR\b/, mode: /highspeed|longdistance/, r: { wiki: 'VR-Yhtymä', pics: { out: 'Sm3 Pendolino Pasilassa tammikuussa 2024.jpg', bistro: 'Pendolino interior VR Class Sm3 bar.jpg' }, name: 'VR' } },
  // Mitteleuropa
  { cat: /^EIP$/, r: { wiki: 'PKP-Baureihe ED250', name: 'Pendolino ED250', cars: 7, kmh: 200, maker: 'Alstom', since: 2014 } },
  { op: /České|ČD/i, cat: /^SC$/, r: { wiki: 'ČD-Baureihe 680', name: 'Pendolino 680', cars: 7, kmh: 160 } },
  { op: /MÁV/i, mode: /regional|suburban/, r: { wiki: 'Stadler Flirt', pics: { out: 'Flirt 415 113 Győr.jpg' }, name: 'Stadler FLIRT', maker: 'Stadler' } },
]
/** Das passende Bild zu einem Wagen */
export function viewOf(c: Coach, pics: Pics = {}): View | undefined {
  const want: View[] = c.type === 'restaurant' || c.offers.includes('bistro') ? ['bistro'] : c.offers.includes('business') ? ['business', 'first'] : c.classes.includes(1) ? ['first'] : c.offers.includes('family') && pics.family ? ['family'] : c.offers.includes('quiet') && pics.quiet ? ['quiet'] : ['second']
  return c.type === 'locomotive' ? undefined : want.find((v) => pics[v])
}
export function rolling(line: Line, land?: string): Rolling | undefined {
  return RULES.find((x) => (!x.op || x.op.test(line.operator ?? '')) && (!x.cat || x.cat.test(line.category)) && (!x.mode || x.mode.test(line.mode)) && (!x.land || (!!land && x.land.includes(land))))?.r
}

/** vagonWEB führt die Reihung fast jedes Zuges in Europa. Die Daten dürfen nicht automatisch ausgelesen werden, darum nur der direkte Weg dorthin. */
const ZEME: [RegExp, string][] = [
  [/ÖBB/, 'ÖBB'], [/westbahn/i, 'WB'], [/regiojet/i, 'RJCZ'], [/^DB|Deutsche Bahn/i, 'DB'], [/SBB/, 'SBB'], [/České|^ČD/i, 'ČD'], [/ZSSK|Slovensko/i, 'ZSSK'], [/MÁV/i, 'MÁV'], [/PKP Intercity|PKP IC/i, 'PKPIC'],
  [/Slovenske železnice|^SŽ/i, 'SŽ'], [/^HŽ/i, 'HŽ'], [/trenitalia/i, 'FS'], [/^SNCF/i, 'SNCF'], [/^NS\b/, 'NS'], [/SNCB|NMBS/i, 'SNCB'], [/^DSB/i, 'DSB'], [/^SJ\b/, 'SJ'], [/CFR/i, 'CFR'], [/leo express/i, 'LEO'],
]
const LAND: Record<string, string> = { AT: 'ÖBB', DE: 'DB', CH: 'SBB', CZ: 'ČD', SK: 'ZSSK', HU: 'MÁV', PL: 'PKPIC', SI: 'SŽ', HR: 'HŽ', IT: 'FS', FR: 'SNCF', NL: 'NS', BE: 'SNCB', DK: 'DSB', SE: 'SJ', RO: 'CFR' }
export function vagonweb(line: Line, day: string, land?: string): string | undefined {
  if (!line.number) return undefined
  const zeme = ZEME.find(([r]) => r.test(line.operator ?? ''))?.[1] ?? (land && LAND[land])
  if (!zeme) return undefined
  // Der Fahrplan wechselt Mitte Dezember. Ab dann gilt das neue Jahr.
  const [y, m, d] = day.split('-').map(Number)
  const start = 14 - new Date(Date.UTC(y, 11, 14)).getUTCDay()
  const year = m === 12 && d >= start ? y + 1 : y
  return `https://www.vagonweb.cz/razeni/vlak.php?${new URLSearchParams({ zeme, kategorie: line.category, cislo: line.number, nazev: '', rok: String(year), lang: 'de' })}`
}
