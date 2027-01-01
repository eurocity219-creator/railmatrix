/**
 * Linien statt Zugnummern. Die ÖBB liefert bei vielen Regionalzügen als Namen nur die Zugnummer ("R 1504").
 * Am Bahnsteig steht aber die Linie ("R 3"). Sie steckt in der Fahrtkennung der ÖBB-Fahrplandaten
 * ("….7.TA.2-RX3-T-j27-1.5.R" ist REX 3). Fehlt die Kennung, ordnen wir nach Start, Ziel und Nummernkreis zu.
 * Belege: ÖBB-Fahrplanbilder 100, 111, 190, 201, 300, 511, 700, 901 (dort steht über jeder Zugnummer die Linie),
 * ÖBB "Fahrplan 2026/2027" für Salzburg, Tirol, Vorarlberg, Oberösterreich und Ostregion. Gelesen am 31.12.2026.
 */
import type { Line } from '../shared/types.ts'

interface Rule { nr: string; cats: string[]; /** Beide Enden müssen vorkommen */ at: string[]; /** Eines davon muss dabei sein */ need?: string[]; /** Nummernkreis, wo die Enden nicht reichen */ num?: RegExp }
const RULES: Rule[] = [
  // Salzburg
  { nr: '3', cats: ['R'], at: ['Salzburg Hbf', 'Freilassing', 'Bischofshofen', 'Schwarzach-St.Veit', 'Zell am See', 'Saalfelden'], need: ['Saalfelden', 'Zell am See'] },
  { nr: '9', cats: ['R'], at: ['Bischofshofen', 'Radstadt', 'Schladming', 'Stainach-Irdning', 'Liezen', 'Selzthal', 'Leoben Hbf', 'Bruck/Mur'] },
  { nr: '21', cats: ['R', 'REX'], at: ['Freilassing', 'Salzburg Taxham Europark', 'Salzburg Taxham Europark S-Bahn', 'Salzburg Hbf', 'Neumarkt/Wallersee', 'Friedburg', 'Mattighofen', 'Braunau/Inn'], need: ['Friedburg', 'Mattighofen', 'Braunau/Inn'] },
  // Tirol und Vorarlberg
  { nr: '1', cats: ['REX'], at: ['Innsbruck Hbf', 'Telfs-Pfaffenhofen', 'Ötztal-Bahnhof', 'Imst-Pitztal', 'Landeck-Zams', 'St.Anton/Arlberg'] },
  { nr: '2', cats: ['REX'], at: ['Innsbruck Hbf', 'Jenbach', 'Wörgl Hbf', 'Kufstein'] },
  { nr: '1', cats: ['CJX'], at: ['Innsbruck Hbf', 'Wörgl Hbf', 'Kufstein'] },
  { nr: '1', cats: ['REX', 'R'], at: ['Bludenz', 'Feldkirch', 'Dornbirn', 'Bregenz', 'Bregenz Hafen', 'Lochau-Hörbranz', 'Lindau-Reutin', 'Lindau-Insel'] },
  // Westbahn
  { nr: '5', cats: ['CJX'], at: ['Wien Westbahnhof', 'St. Pölten Hbf', 'Amstetten', 'Waidhofen/Ybbs', 'Kleinreifling', 'Selzthal'] },
  { nr: '51', cats: ['REX'], at: ['Wien Westbahnhof', 'St. Pölten Hbf'], num: /^16\d\d$/ },
  { nr: '52', cats: ['R'], at: ['St. Pölten Hbf', 'Pöchlarn', 'Amstetten'] },
  { nr: '57', cats: ['R'], at: ['Pöchlarn', 'Wieselburg/Erlauf', 'Scheibbs'], need: ['Scheibbs', 'Wieselburg/Erlauf'] },
  { nr: '44', cats: ['R'], at: ['St. Pölten Hbf', 'Herzogenburg', 'Krems/Donau', 'Hadersdorf/Kamp', 'Horn', 'Sigmundsherberg'] },
  // Ostregion
  { nr: '1', cats: ['REX'], at: ['Wiener Neustadt Hbf', 'Wien Meidling', 'Wien Hbf', 'Wien Floridsdorf', 'Gänserndorf', 'Hohenau', 'Bernhardsthal', 'Břeclav'], need: ['Hohenau', 'Bernhardsthal', 'Břeclav'] },
  { nr: '1', cats: ['REX'], at: ['Wiener Neustadt Hbf', 'Wien Meidling', 'Wien Hbf', 'Wien Floridsdorf', 'Gänserndorf'], num: /^223\d\d$/ },
  { nr: '7', cats: ['REX'], at: ['Wien Floridsdorf', 'Wien Hbf', 'Flughafen Wien', 'Fischamend', 'Hainburg/Donau', 'Wolfsthal'] },
  { nr: '8', cats: ['REX'], at: ['Wien Hbf', 'Marchegg', 'Devínska Nová Ves', 'Bratislava hl.st.', 'Bratislava hlavná stanica'], need: ['Devínska Nová Ves', 'Bratislava hl.st.', 'Bratislava hlavná stanica'] },
  { nr: '81', cats: ['R'], at: ['Wien Hbf', 'Marchegg'] },
  { nr: '81', cats: ['REX'], at: ['Wien Hbf', 'Marchegg'], num: /^25[4-9]\d$/ },
  { nr: '95', cats: ['R'], at: ['Wien Hbf', 'Kledering', 'Traiskirchen Aspangbahn'] },
  { nr: '6', cats: ['REX'], at: ['Wien Hbf', 'Pama', 'Bratislava-Petržalka', 'Sopron', 'Deutschkreutz'] },
  { nr: '62', cats: ['REX', 'R'], at: ['Wien Hbf', 'Bruck/Leitha', 'Nickelsdorf', 'Hegyeshalom', 'Győr'], need: ['Nickelsdorf', 'Hegyeshalom', 'Győr'] },
  { nr: '63', cats: ['REX', 'R'], at: ['Wien Hbf', 'Neusiedl/See', 'Pamhagen', 'Fertőszentmiklós'], need: ['Pamhagen', 'Fertőszentmiklós'] },
  { nr: '64', cats: ['REX', 'R'], at: ['Wien Hbf', 'Neusiedl/See', 'Eisenstadt', 'Wulkaprodersdorf'], num: /^26\d\d$/ },
  { nr: '65', cats: ['REX', 'R'], at: ['Wien Hbf', 'Wien Meidling', 'Eisenstadt'], num: /^78\d\d$/ },
  { nr: '9', cats: ['CJX'], at: ['Wien Hbf', 'Wien Meidling', 'Wien Floridsdorf', 'Wiener Neustadt Hbf', 'Gloggnitz', 'Payerbach-Reichenau'], num: /^229\d\d$/ },
  // Oberösterreich
  { nr: '50', cats: ['REX'], at: ['Linz Hbf', 'Wels Hbf', 'Neumarkt-Kallham', 'Schärding', 'Passau Hbf'], need: ['Passau Hbf', 'Schärding'] },
  { nr: '51', cats: ['REX', 'R'], at: ['Wels Hbf', 'Neumarkt-Kallham', 'Ried im Innkreis', 'Braunau/Inn', 'Simbach(Inn)'], need: ['Braunau/Inn', 'Simbach(Inn)'] },
  { nr: '70', cats: ['REX'], at: ['Attnang-Puchheim', 'Gmunden', 'Bad Ischl', 'Obertraun-Dachsteinhöhlen', 'Bad Aussee', 'Stainach-Irdning', 'Selzthal'], need: ['Attnang-Puchheim', 'Bad Ischl', 'Bad Aussee'] },
]
const plain = (s: string) => s.toLowerCase().replace(/hauptbahnhof/g, 'hbf').replace(/-\s?pomogy/g, '').replace(/\bbahnhof\b|\bbahnhst\b|\s-\s.*$/g, '').replace(/[^\p{L}\d]/gu, '')

/** Diese IR-Linien gibt es nur als IR, in deutschen Daten fehlt dort die Gattung */
const SWISS_IR = new Set(['13', '15', '16', '17', '26', '27', '35', '36', '46', '57', '65', '66', '70', '75', '90'])

/** Linie aus der Fahrtkennung der ÖBB: R3, RX3 (REX 3), CX9 und CJ5 (CJX), ST3 (S3 in Tirol) */
export const lineCode = (trip?: string) => trip?.match(/\.(?:TA|T\d)\.\d+-(?:R|RX|RE|CX|CJ|S[A-Z]?)(\d{1,3})-(?:[A-Z]-)?j\d+/)?.[1]

/** "R 1504" von Salzburg nach Saalfelden wird "R 3". Unbekanntes wird "REX" ohne Nummer, denn eine Zugnummer ist keine Linie. */
export function lineName(line: Line, from?: string, to?: string, trip?: string): Line {
  if (/SBB|BLS|Thurbo|Südostbahn/i.test(line.operator ?? '') && /^\d{1,2}$/.test(line.name)) {
    if (line.mode === 'suburban') return { ...line, name: `S${line.name}`, category: 'S' }
    if (SWISS_IR.has(line.name)) return { ...line, name: `IR ${line.name}`, category: 'IR' }
  }
  // In den deutschen Daten stehen S-Bahnen aus Österreich und der Schweiz nur als Zahl: "3" ist die S3 in Salzburg
  if (line.mode === 'suburban' && /^\d{1,2}$/.test(line.name) && /DELFI|_at-|_ch-/.test(trip ?? '')) return { ...line, name: `S${line.name}`, category: 'S' }
  // Die Raaberbahn nennt ihre REX in Österreich ungarisch "SZ"
  const sz = line.name.match(/^SZ (7\d{3})$/)
  if (sz) {
    const as = lineName({ ...line, name: `REX ${sz[1]}`, category: 'REX' }, from, to)
    return /\d/.test(as.name) ? as : line
  }
  const m = line.name.match(/^(S|R|RE|RB|REX|CJX)\s?(\d{3,6})$/)
  if (!m) return line
  const [, cat, digits] = m
  // Dreistellig gibt es echte Linien in Deutschland (RB 100), vierstellig nicht mehr
  if (digits.length < 4 && !/ÖBB/.test(line.operator ?? '')) return line
  const number = line.number ?? digits
  const code = lineCode(trip)
  if (code) return { ...line, name: cat === 'S' ? `S${code}` : `${cat} ${code}`, number }
  if (from && to) {
    const [a, z] = [plain(from), plain(to)]
    const hit = RULES.find((r) => {
      if (!r.cats.includes(cat) || (r.num && !r.num.test(digits))) return false
      const at = r.at.map(plain)
      return a !== z && at.includes(a) && at.includes(z) && (!r.need || r.need.map(plain).some((n) => n === a || n === z))
    })
    if (hit) return { ...line, name: `${cat} ${hit.nr}`, number }
  }
  return { ...line, name: cat, number }
}
