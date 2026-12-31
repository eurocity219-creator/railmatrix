/**
 * Welcher Zug fährt hier üblicherweise? Nur für Bild und Eckdaten.
 * Die Angabe ist typisch für die Gattung und keine Aussage über den Zug von heute.
 */
import type { Coach, Line } from './types.ts'

export interface Rolling { /** Artikel in der deutschen Wikipedia */ wiki: string; /** Suche nach einem passenden Foto auf Wikimedia Commons */ pic?: string; name: string; cars?: number; kmh?: number; maker?: string; since?: number; /** Übliche Reihung, wo sie fest ist */ coaches?: Coach[] }
const c = (type: string, classes: number[], offers: string[] = []): Coach => ({ type, classes, offers })
const RAILJET: Coach[] = [c('locomotive', []), c('standard', [2], ['family']), c('standard', [2], ['wheelchair']), c('standard', [2]), c('standard', [2]), c('restaurant', [1]), c('standard', [1]), c('standard', [1], ['quiet'])]

interface Rule { op?: RegExp; cat?: RegExp; mode?: RegExp; land?: string[]; r: Rolling }
const RULES: Rule[] = [
  // Österreich
  { op: /westbahn/i, r: { wiki: 'Stadler KISS', pic: 'WESTbahn Stadler KISS', name: 'Stadler KISS der WESTbahn', kmh: 200, maker: 'Stadler' } },
  { op: /regiojet/i, r: { wiki: 'Regiojet', pic: 'RegioJet Vectron train', name: 'RegioJet' } },
  { op: /ÖBB|MÁV|ČD|České/i, cat: /^RJX?$/, r: { wiki: 'Railjet 1. Generation', name: 'Railjet', cars: 7, kmh: 230, maker: 'Siemens', since: 2008, coaches: RAILJET } },
  { cat: /^NJ$/, r: { wiki: 'ÖBB Nightjet', pic: 'Nightjet ÖBB train', name: 'Nightjet' } },
  { op: /ÖBB/, cat: /^(S|R|REX|CJX|RE)$/, r: { wiki: 'Siemens Desiro', pic: 'ÖBB 4744 Cityjet', name: 'Cityjet (Desiro ML)', cars: 3, kmh: 160, maker: 'Siemens', since: 2015 } },
  { op: /ÖBB/, cat: /^(IC|EC|D|IR|EN)$/, r: { wiki: 'Eurosprinter', pic: 'ÖBB 1116 Taurus Intercity', name: 'Taurus-Lokomotive', kmh: 230, maker: 'Siemens', since: 2000 } },
  // Deutschland
  { cat: /^ICE$/, r: { wiki: 'Intercity-Express', pic: 'ICE 4 Baureihe 412', name: 'ICE' } },
  { cat: /^IC$/, land: ['DE'], r: { wiki: 'Intercity', pic: 'Intercity 2 DB 146 Doppelstock', name: 'Intercity 2' } },
  { op: /flix/i, r: { wiki: 'Flixtrain', name: 'FlixTrain' } },
  { op: /S-Bahn München/i, r: { wiki: 'DB-Baureihe 423', name: 'Baureihe 423', cars: 4, kmh: 140 } },
  { op: /S-Bahn Berlin/i, r: { wiki: 'DB-Baureihe 481', name: 'Baureihe 481' } },
  // Schweiz
  { op: /thurbo/i, r: { wiki: 'Stadler GTW', name: 'Stadler GTW' } },
  { op: /südostbahn/i, r: { wiki: 'Stadler Flirt', pic: 'SOB RABe 526 Traverso', name: 'Stadler FLIRT', maker: 'Stadler' } },
  { op: /rhätische/i, r: { wiki: 'Rhätische Bahn', pic: 'RhB ABe 8/12 Allegra', name: 'Rhätische Bahn' } },
  { op: /SBB/, cat: /^(EC|ECE)$/, r: { wiki: 'SBB RABe 501', name: 'Giruno (RABe 501)', cars: 11, kmh: 250, maker: 'Stadler', since: 2019 } },
  { op: /SBB/, cat: /^(IC|IR)$/, r: { wiki: 'SBB RABe 502', name: 'Fernverkehrs-Doppelstockzug', kmh: 200, maker: 'Bombardier', since: 2018 } },
  { op: /SBB/, cat: /^(S|R|RE)$/, r: { wiki: 'SBB RABe 511', name: 'Regio-Dosto (RABe 511)', maker: 'Stadler', kmh: 160 } },
  { op: /BLS/i, r: { wiki: 'Stadler KISS', pic: 'BLS RABe 515 MUTZ', name: 'MUTZ (RABe 515)', cars: 4, kmh: 160, maker: 'Stadler' } },
  // Italien
  { cat: /^FR$/, land: ['IT', 'FR'], r: { wiki: 'Frecciarossa 1000', pic: 'Frecciarossa 1000 ETR 400', name: 'Frecciarossa 1000', cars: 8, kmh: 300, since: 2015 } },
  { op: /italo|NTV/i, r: { wiki: 'Nuovo Trasporto Viaggiatori', pic: 'Italo EVO NTV train', name: 'Italo', kmh: 300 } },
  // Frankreich, Benelux, Großbritannien
  { op: /eurostar/i, r: { wiki: 'Eurostar', pic: 'Eurostar e320 train', name: 'Eurostar', kmh: 300 } },
  { cat: /^(TGV|OUIGO)$/, r: { wiki: 'TGV', name: 'TGV', kmh: 320 } },
  { op: /^NS\b/, cat: /^(IC|Intercity)$/i, r: { wiki: 'NS-Baureihe DD-IRM', name: 'NS VIRM' } },
  { op: /SNCB|NMBS/i, cat: /^IC$/, r: { wiki: 'Nationale Gesellschaft der Belgischen Eisenbahnen', pic: 'NMBS M7 HLE 18 train', name: 'NMBS/SNCB' } },
  // Spanien
  { op: /iryo/i, r: { wiki: 'Iryo', pic: 'Iryo train Frecciarossa Madrid', name: 'iryo, Frecciarossa 1000', cars: 8, kmh: 310 } },
  { cat: /^AVE$/, r: { wiki: 'Alta Velocidad Española', pic: 'AVE S-103 Renfe', name: 'AVE', kmh: 310 } },
  // Norden
  { op: /^SJ\b/, mode: /highspeed|longdistance/, r: { wiki: 'SJ X2', name: 'SJ X 2000', kmh: 200 } },
  { op: /^VR\b/, mode: /highspeed|longdistance/, r: { wiki: 'VR-Yhtymä', pic: 'VR Pendolino Sm3', name: 'VR' } },
  // Mitteleuropa
  { cat: /^EIP$/, r: { wiki: 'PKP-Baureihe ED250', name: 'Pendolino ED250', cars: 7, kmh: 200, maker: 'Alstom', since: 2014 } },
  { op: /České|ČD/i, cat: /^SC$/, r: { wiki: 'ČD-Baureihe 680', name: 'Pendolino 680', cars: 7, kmh: 160 } },
  { op: /MÁV/i, mode: /regional|suburban/, r: { wiki: 'Stadler Flirt', pic: 'MÁV Stadler FLIRT 415', name: 'Stadler FLIRT', maker: 'Stadler' } },
]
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
