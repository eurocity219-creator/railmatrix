/** Berühmte Strecken, Tunnel und Brücken. Was davon belegt ist, steht in checked.ts. Bilder und Texte kommen aus der Wikipedia. */
import { KM_OPEN, MARK_OK, NO_SOURCE, SPOT, YEAR_OPEN } from './checked.ts'
import { MORE } from './landmarks-more.ts'

export type LandmarkKind = 'tunnel' | 'bridge' | 'line' | 'pass' | 'view'
export interface Landmark {
  id: string; name: string; kind: LandmarkKind
  /** [lon, lat]. Tunnel und Strecken haben zwei Enden. */
  a: [number, number]; b?: [number, number]
  km?: number; year?: number; /** Leer, wenn der Satz nicht belegt ist. Dann spricht nur die Wikipedia. */ note: string; noteEn: string
  /** Länge dient nur der Rechnung, der Artikel bestätigt sie nicht */
  kmOpen?: boolean
  /** Artikel in der deutschen Wikipedia, für Bild und Text */
  wiki: string
  building?: boolean
  /** Foto auf Wikimedia Commons, wenn der Artikel nur eine Karte zeigt */
  pic?: string
  /** Ab welcher Zoomstufe sichtbar */
  z?: number
}
const T = (id: string, name: string, a: [number, number], b: [number, number], km: number, year: number, note: string, noteEn: string, wiki = name, more: Partial<Landmark> = {}): Landmark => ({ id, name, kind: 'tunnel', a, b, km, year, note, noteEn, wiki, ...more })
const P = (id: string, name: string, kind: LandmarkKind, a: [number, number], year: number | undefined, note: string, noteEn: string, wiki = name, more: Partial<Landmark> = {}): Landmark => ({ id, name, kind, a, year, note, noteEn, wiki, ...more })

const FAMOUS: Landmark[] = [
  // Tunnel
  T('gotthard-basis', 'Gotthard-Basistunnel', [8.6476, 46.8366], [8.9265, 46.3731], 57.1, 2016, 'Längster Eisenbahntunnel der Welt, unter bis zu 2300 m Fels.', 'Longest railway tunnel in the world, under up to 2300 m of rock.', 'Gotthard-Basistunnel', { z: 4, pic: 'Nordportal Gotthard-Basistunnel.jpg' }),
  T('loetschberg-basis', 'Lötschberg-Basistunnel', [7.65, 46.5725], [7.829, 46.3106], 34.6, 2007, 'Kürzester Weg von Bern ins Wallis.', 'Shortest way from Bern to the Valais.', 'Lötschberg-Basistunnel', { z: 5 }),
  T('ceneri-basis', 'Ceneri-Basistunnel', [8.9863, 46.1562], [8.9347, 46.0254], 15.4, 2020, 'Vollendet die Flachbahn durch die Alpen.', 'Completes the flat route through the Alps.', 'Ceneri-Basistunnel', { z: 7, pic: 'Camorino, Nordportal Ceneri Basistunnel.jpg' }),
  T('simplon', 'Simplontunnel', [8.006, 46.324], [8.201, 46.206], 19.8, 1906, 'Über 70 Jahre lang der längste Tunnel der Welt.', 'The longest tunnel in the world for more than 70 years.', 'Simplontunnel', { z: 6 }),
  T('loetschberg', 'Lötschbergtunnel', [7.676, 46.483], [7.756, 46.369], 14.6, 1913, 'Scheiteltunnel der alten Bergstrecke zwischen Kandersteg und Goppenstein.', 'Summit tunnel of the old mountain line between Kandersteg and Goppenstein.', 'Lötschbergtunnel', { z: 7, pic: 'Lötschbergtunnel Nordportal.JPG' }),
  T('gotthard', 'Gotthardtunnel', [8.5886, 46.6628], [8.6037, 46.5283], 15, 1882, 'Scheiteltunnel der historischen Gotthardbahn zwischen Göschenen und Airolo.', 'Summit tunnel of the historic Gotthard line between Göschenen and Airolo.', 'Gotthardtunnel', { z: 7 }),
  T('vereina', 'Vereinatunnel', [9.9, 46.861], [10.095, 46.775], 19, 1999, 'Längster Meterspurtunnel der Welt, mit Autoverlad ins Engadin.', 'Longest metre-gauge tunnel in the world, with car shuttle to the Engadine.', 'Vereinatunnel', { z: 7, pic: 'Vereinatunnel Selfranga.jpg' }),
  T('furka-basis', 'Furka-Basistunnel', [8.348, 46.533], [8.5, 46.596], 15.4, 1982, 'Hier fährt der Glacier Express.', 'The Glacier Express runs through here.', 'Furka-Basistunnel', { z: 8 }),
  T('arlberg', 'Arlbergtunnel', [10.266, 47.129], [10.124, 47.132], 10.6, 1884, 'Verbindet Tirol und Vorarlberg unter dem Arlberg.', 'Links Tyrol and Vorarlberg beneath the Arlberg.', 'Arlbergtunnel (Eisenbahn)', { z: 6 }),
  T('tauern', 'Tauerntunnel', [13.1355, 47.0763], [13.1723, 47.0053], 8.4, 1909, 'Scheitel der Tauernbahn zwischen Böckstein und Mallnitz.', 'Summit of the Tauern line between Böckstein and Mallnitz.', 'Tauerntunnel (Eisenbahn)', { z: 7 }),
  T('koralm', 'Koralmtunnel', [15.2635, 46.8108], [14.8612, 46.7302], 32.9, 2025, 'Längster Bahntunnel Österreichs. Graz–Klagenfurt dauert seither rund 45 Minuten.', 'Longest railway tunnel in Austria. Graz–Klagenfurt now takes about 45 minutes.', 'Koralmtunnel', { z: 5 }),
  T('semmering-basis', 'Semmering-Basistunnel', [15.937, 47.672], [15.67, 47.603], 27.3, 2030, 'Im Bau. Soll die Fahrt Wien–Graz auf unter zwei Stunden verkürzen.', 'Under construction. Will cut Vienna–Graz to under two hours.', 'Semmering-Basistunnel', { z: 7, building: true, pic: 'Gloggnitz - Semmering-Basistunnel, Ostportal (2019).JPG' }),
  T('brenner-basis', 'Brenner-Basistunnel', [11.402, 47.245], [11.61, 46.787], 55, 2032, 'Im Bau. Mit der Umfahrung Innsbruck 64 km, dann die längste unterirdische Bahnverbindung der Welt.', 'Under construction. 64 km with the Innsbruck bypass, then the longest underground railway link in the world.', 'Brennerbasistunnel', { z: 6, building: true }),
  T('karawanken', 'Karawankentunnel', [14.0259, 46.5209], [14.0155, 46.4493], 8, 1906, 'Unter dem Grenzkamm von Kärnten nach Slowenien.', 'Beneath the border ridge from Carinthia to Slovenia.', 'Karawankentunnel (Eisenbahn)', { z: 8 }),
  T('wienerwald', 'Wienerwaldtunnel', [16.2347, 48.2062], [16.0793, 48.2859], 13.4, 2012, 'Mit 230 km/h unter dem Wienerwald.', 'At 230 km/h beneath the Vienna Woods.', 'Wienerwaldtunnel', { z: 9 }),
  T('eurotunnel', 'Eurotunnel', [1.156, 51.097], [1.78, 50.923], 50.5, 1994, '38 km davon liegen unter dem Meer, die längste Unterwasserstrecke eines Tunnels.', '38 km run under the sea, the longest undersea section of any tunnel.', 'Eurotunnel', { z: 4 }),
  T('mont-cenis', 'Mont-Cenis-Tunnel', [6.6686, 45.1943], [6.7092, 45.0816], 13.7, 1871, 'Der erste große Alpentunnel, zwischen Frankreich und Italien.', 'The first great Alpine tunnel, between France and Italy.', 'Mont-Cenis-Eisenbahntunnel', { z: 7 }),
  T('apennin', 'Apennin-Basistunnel', [11.188, 44.199], [11.153, 44.049], 18.5, 1934, 'Teil der Direttissima zwischen Bologna und Florenz.', 'Part of the Direttissima between Bologna and Florence.', 'Apennin-Basistunnel', { z: 8, pic: 'Vernio - portale Grande Galleria dell\'Appennino - locomotiva E.428.jpg' }),
  T('guadarrama', 'Guadarrama-Tunnel', [-3.7754, 40.7775], [-4.0693, 40.9012], 28.4, 2007, 'Auf der Schnellfahrstrecke Madrid–Segovia–Valladolid.', 'On the high-speed line Madrid–Segovia–Valladolid.', 'Guadarrama-Tunnel', { z: 7 }),
  T('blix', 'Blixtunnel', [10.77, 59.895], [10.835, 59.735], 19.5, 2022, 'Längster Bahntunnel Skandinaviens, von Oslo nach Ski.', 'Longest railway tunnel in Scandinavia, from Oslo to Ski.', 'Blixtunnel', { z: 8, pic: 'Blixtunnelen og Roåstunnelen søndre portal ved Ski.jpg' }),
  T('hallandsas', 'Hallandsåstunnel', [12.905, 56.43], [12.83, 56.363], 8.7, 2015, 'Nach 23 Jahren Bau eröffnet, auf dem Weg Malmö–Göteborg.', 'Opened after 23 years of construction, between Malmö and Gothenburg.', 'Hallandsåstunnel', { z: 8, pic: 'Båstad\'s new station.jpg' }),

  // Berühmte Strecken
  { id: 'semmeringbahn', name: 'Semmeringbahn', kind: 'line', a: [15.941, 47.674], b: [15.676, 47.605], km: 41, year: 1854, note: 'Erste Gebirgsbahn Europas mit Normalspur, 16 Viadukte und 15 Tunnel. UNESCO-Welterbe seit 1998.', noteEn: 'First standard-gauge mountain railway in Europe, 16 viaducts and 15 tunnels. UNESCO World Heritage since 1998.', wiki: 'Semmeringbahn', z: 5 },
  { id: 'albula', name: 'Albulabahn', kind: 'line', a: [9.449, 46.697], b: [9.836, 46.498], km: 62, year: 1904, note: 'Kehrtunnel und Viadukte von Thusis nach St. Moritz. UNESCO-Welterbe seit 2008.', noteEn: 'Spiral tunnels and viaducts from Thusis to St. Moritz. UNESCO World Heritage since 2008.', wiki: 'Albulabahn', z: 6 },
  { id: 'arlbergbahn', name: 'Arlbergbahn', kind: 'line', a: [11.401, 47.263], b: [9.82, 47.158], km: 136, year: 1884, note: 'Von Innsbruck nach Bludenz, mit der Trisannabrücke vor Schloss Wiesberg.', noteEn: 'From Innsbruck to Bludenz, with the Trisanna Bridge next to Wiesberg Castle.', wiki: 'Arlbergbahn', z: 7, pic: 'ÖBB 1116 200-5 bei Landeck.jpg' },
  { id: 'tauernbahn', name: 'Tauernbahn', kind: 'line', a: [13.154, 47.319], b: [13.496, 46.797], km: 81, year: 1909, note: 'Von Schwarzach-St. Veit über Gastein nach Spittal.', noteEn: 'From Schwarzach-St. Veit via Gastein to Spittal.', wiki: 'Tauernbahn', z: 7 },
  { id: 'rhein', name: 'Oberes Mittelrheintal', kind: 'view', a: [7.729, 50.139], year: undefined, note: 'Burgen und die Loreley zwischen Bingen und Koblenz. UNESCO-Welterbe seit 2002.', noteEn: 'Castles and the Loreley between Bingen and Koblenz. UNESCO World Heritage since 2002.', wiki: 'Oberes Mittelrheintal', z: 6 },
  P('elbtal', 'Sächsische Schweiz', 'view', [14.18, 50.918], undefined, 'Sandsteinfelsen direkt am Zugfenster zwischen Dresden und Děčín.', 'Sandstone cliffs right by the train window between Dresden and Děčín.', 'Sächsische Schweiz', { z: 7 }),
  P('schwarzwald', 'Schwarzwaldbahn', 'line', [8.233, 48.133], 1873, '39 Tunnel und zwei Doppelschleifen zwischen Offenburg und Konstanz.', '39 tunnels and two double loops between Offenburg and Konstanz.', 'Schwarzwaldbahn (Baden)', { z: 7, pic: 'Triberg-Bahnerlebnispfad-200-oberer Dreibahnenblick-Zug-2025-gje.jpg' }),
  P('geislingen', 'Geislinger Steige', 'line', [9.839, 48.624], 1850, 'Eine der ersten Gebirgsüberquerungen einer Eisenbahn in Europa.', 'One of the first railway mountain crossings in Europe.', 'Geislinger Steige', { z: 8, pic: 'ICE 3 - Geislinger Steige (3886929530).jpg' }),
  P('cinque', 'Cinque Terre', 'view', [9.709, 44.128], 1874, 'Die Bahn verbindet fünf Dörfer an der Steilküste, meist durch Tunnel.', 'The railway links five cliffside villages, mostly through tunnels.', 'Cinque Terre', { z: 7, pic: 'Vernazza harbour panorama, Cinque Terre, Liguria, Italy, April 2026.jpg' }),
  P('flam', 'Flåmsbana', 'line', [7.1235, 60.735], 1940, '20 km mit bis zu 5,5 % Gefälle hinunter zum Fjord.', '20 km down to the fjord on gradients of up to 5.5 %.', 'Flåmsbana', { z: 6 }),
  P('finse', 'Finse, Bergenbahn', 'pass', [7.504, 60.602], 1909, 'Höchster Bahnhof Norwegens auf 1222 m.', 'Highest station in Norway at 1222 m.', 'Bahnhof Finse', { z: 7 }),
  P('polar', 'Polarkreis, Nordlandsbanen', 'view', [15.321, 66.552], undefined, 'Hier überquert der Zug auf dem Saltfjellet den Polarkreis.', 'The train crosses the Arctic Circle here on the Saltfjellet.', 'Nordlandsbane', { z: 5 }),
  P('gesaeuse', 'Gesäuse', 'view', [14.63, 47.59], 1872, 'Schlucht der Enns im Nationalpark.', 'Gorge of the Enns in the national park.', 'Gesäuse', { z: 9, pic: 'Admont and the Hochtor Mountain Range (30051241145).jpg' }),
  P('wachau', 'Wachau', 'view', [15.42, 48.366], 1909, 'Donautal zwischen Krems und Melk. UNESCO-Welterbe seit 2000.', 'Danube valley between Krems and Melk. UNESCO World Heritage since 2000.', 'Wachau', { z: 8 }),
  P('ospizio', 'Ospizio Bernina', 'pass', [10.021, 46.409], 1910, 'Höchster Punkt der Berninabahn auf 2253 m, ganz ohne Zahnrad.', 'Highest point of the Bernina line at 2253 m, without any rack.', 'Berninabahn', { z: 7 }),
  P('brenner', 'Brennerpass', 'pass', [11.505, 47.002], 1867, 'Die Bahn überquert den Pass auf 1371 m ohne Scheiteltunnel.', 'The railway crosses the pass at 1371 m without a summit tunnel.', 'Brennerpass', { z: 7 }),
  P('mittenwald', 'Mittenwaldbahn', 'line', [11.299, 47.264], 1912, 'Klettert durch die Martinswand hoch über Innsbruck.', 'Climbs through the Martinswand high above Innsbruck.', 'Mittenwaldbahn', { z: 8, pic: 'Mittenwaldbahn Ausweiche Martinswand 2012-09-30.jpg' }),

  // Brücken
  P('landwasser', 'Landwasserviadukt', 'bridge', [9.6756, 46.6808], 1902, '65 m hoch, führt im Bogen direkt in den Tunnel.', '65 m high, curving straight into a tunnel.', 'Landwasserviadukt', { z: 7 }),
  P('brusio', 'Kreisviadukt Brusio', 'bridge', [10.129, 46.254], 1908, 'Der Zug fährt eine offene Schleife, um Höhe zu verlieren.', 'The train runs an open loop to lose height.', 'Kreisviadukt von Brusio', { z: 8, pic: 'RhB ABe 4-4 III Kreisviadukt Brusio.jpg' }),
  P('sitter', 'Sitterviadukt', 'bridge', [9.324, 47.4], 1910, 'Mit 99 m die höchste Bahnbrücke der Schweiz.', 'At 99 m the highest railway bridge in Switzerland.', 'Sitterviadukt (Südostbahn)', { z: 8, pic: 'Sitterviadukt - Eisenbahnbrücke.jpg' }),
  P('goeltzsch', 'Göltzschtalbrücke', 'bridge', [12.244, 50.623], 1851, 'Größte Ziegelbrücke der Welt, 78 m hoch.', 'Largest brick bridge in the world, 78 m high.', 'Göltzschtalbrücke', { z: 7 }),
  P('hohenzollern', 'Hohenzollernbrücke', 'bridge', [6.9656, 50.9414], 1911, 'Eine der meistbefahrenen Bahnbrücken der Welt, vor dem Kölner Dom.', 'One of the busiest railway bridges in the world, next to Cologne Cathedral.', 'Hohenzollernbrücke (Köln)', { z: 9, pic: 'Hohenzollernbrücke Kölner Dom.jpg' }),
  P('hindenburg', 'Hindenburgdamm', 'bridge', [8.525, 54.885], 1927, '11 km durch das Wattenmeer nach Sylt.', '11 km through the Wadden Sea to Sylt.', 'Hindenburgdamm', { z: 7 }),
  P('rendsburg', 'Rendsburger Hochbrücke', 'bridge', [9.682, 54.293], 1913, 'Überquert den Nord-Ostsee-Kanal, mit einer Schleife zum Bahnhof.', 'Crosses the Kiel Canal, with a loop down to the station.', 'Rendsburger Hochbrücke', { z: 8 }),
  P('storebaelt', 'Storebælt-Querung', 'bridge', [11.036, 55.342], 1997, 'Brücke und Tunnel verbinden Fünen und Seeland.', 'Bridge and tunnel link Funen and Zealand.', 'Storebælt-Brücke', { z: 6 }),
  P('oeresund', 'Öresundbrücke', 'bridge', [12.824, 55.572], 2000, 'Knapp 8 km Schrägseilbrücke zwischen Dänemark und Schweden.', 'Cable-stayed bridge of almost 8 km between Denmark and Sweden.', 'Öresundbrücke', { z: 6 }),
  P('forth', 'Forth Bridge', 'bridge', [-3.3885, 56.0005], 1890, 'Stahlriese vor Edinburgh. UNESCO-Welterbe seit 2015.', 'Steel giant near Edinburgh. UNESCO World Heritage since 2015.', 'Forth Bridge', { z: 6 }),
  P('glenfinnan', 'Glenfinnan-Viadukt', 'bridge', [-5.431, 56.876], 1901, '21 Bögen in den schottischen Highlands, bekannt aus dem Kino.', '21 arches in the Scottish Highlands, famous from the cinema.', 'Glenfinnan-Viadukt', { z: 7 }),
  P('garabit', 'Garabit-Viadukt', 'bridge', [3.177, 44.975], 1884, 'Von Gustave Eiffel gebaut, 122 m über der Truyère.', 'Built by Gustave Eiffel, 122 m above the Truyère.', 'Garabit-Viadukt', { z: 7 }),
  P('solkan', 'Salcanobrücke', 'bridge', [13.65, 45.979], 1906, 'Größter Steinbogen einer Eisenbahnbrücke der Welt, 85 m Spannweite.', 'Largest stone arch of any railway bridge in the world, spanning 85 m.', 'Salcanobrücke', { z: 7, pic: 'Solkan railway bridge 02.jpg' }),
  P('trisanna', 'Trisannabrücke', 'bridge', [10.4997, 47.1194], 1884, '87 m über der Schlucht, neben Schloss Wiesberg.', '87 m above the gorge, next to Wiesberg Castle.', 'Trisannabrücke', { z: 9 }),
  P('venedig', 'Ponte della Libertà', 'bridge', [12.29, 45.464], 1846, 'Fast 4 km über die Lagune nach Venedig.', 'Almost 4 km across the lagoon to Venice.', 'Ponte della Libertà', { z: 8 }),
  P('malarijeka', 'Mala-Rijeka-Viadukt', 'bridge', [19.505, 42.545], 1976, 'Mit rund 200 m Höhe lange die höchste Bahnbrücke der Welt, zwischen Belgrad und Bar.', 'At about 200 m, long the highest railway bridge in the world, between Belgrade and Bar.', 'Mala-Rijeka-Viadukt', { z: 6 }),
]

/** Dazu Höhepunkte aus ganz Europa: Seen, Burgen, Viadukte */
export const ALL_MARKS: Landmark[] = [...FAMOUS, ...MORE.filter((m) => !FAMOUS.some((f) => f.id === m.id))]
/** In der App steht nur, was ein Artikel belegt: Satz, Länge, Baujahr. Brücken liegen dort, wo der Artikel sie verortet. */
export const LANDMARKS: Landmark[] = ALL_MARKS.filter((m) => !NO_SOURCE.has(m.id)).map((m) => ({
  ...m, ...(m.kind === 'bridge' && SPOT[m.id] ? { a: SPOT[m.id] } : {}), ...(MARK_OK.has(m.id) ? {} : { note: '', noteEn: '' }), ...(YEAR_OPEN.has(m.id) ? { year: undefined } : {}), ...(KM_OPEN.has(m.id) ? { kmOpen: true } : {}),
}))

export type Side = 'left' | 'right'
/** Auf welcher Seite liegt das Ziel, wenn der Zug bei `at` Kilometern in Pfadrichtung fährt? Voraus, dahinter oder direkt am Gleis: keine Angabe. */
export function sideOf(path: [number, number][], run: number[], at: number, to: [number, number]): Side | undefined {
  // Eine Spur von gut einem Kilometer, damit ein einzelner Knick in der Linie nichts verdreht
  const where = (km: number): [number, number] => {
    const i = Math.max(1, run.findIndex((r) => r >= km) === -1 ? run.length - 1 : run.findIndex((r) => r >= km))
    const f = run[i] > run[i - 1] ? Math.max(0, Math.min(1, (km - run[i - 1]) / (run[i] - run[i - 1]))) : 0
    return [path[i - 1][0] + f * (path[i][0] - path[i - 1][0]), path[i - 1][1] + f * (path[i][1] - path[i - 1][1])]
  }
  const [from, here, next] = [where(at - 0.6), where(at), where(at + 0.6)]
  if (distance(here, to) < 0.15) return undefined
  const k = Math.cos(here[1] * rad)
  const way = [(next[0] - from[0]) * k, next[1] - from[1]]
  const aim = [(to[0] - here[0]) * k, to[1] - here[1]]
  const angle = (Math.atan2(way[0] * aim[1] - way[1] * aim[0], way[0] * aim[0] + way[1] * aim[1]) / rad)
  return Math.abs(angle) < 30 || Math.abs(angle) > 150 ? undefined : angle > 0 ? 'left' : 'right'
}

const RIVALS = [['loetschberg-basis', 'loetschberg'], ['gotthard-basis', 'gotthard']]
const R = 6371
const rad = Math.PI / 180
/** Entfernung in km */
export const distance = (a: [number, number], b: [number, number]) => {
  const x = Math.sin(((b[1] - a[1]) * rad) / 2) ** 2 + Math.cos(a[1] * rad) * Math.cos(b[1] * rad) * Math.sin(((b[0] - a[0]) * rad) / 2) ** 2
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(x)))
}

/** Welche Wahrzeichen liegen an diesem Weg? Tunnel nur, wenn beide Portale passen und auch die Länge dazwischen stimmt. */
export function passing(path: [number, number][]): { mark: Landmark; at: number; side?: Side }[] {
  if (path.length < 2) return []
  const run = [0]
  for (let i = 1; i < path.length; i++) run.push(run[i - 1] + distance(path[i - 1], path[i]))
  /** Nächster Punkt des Weges, auch zwischen zwei Stützpunkten */
  const near = (p: [number, number]) => {
    let best = { d: Infinity, at: 0 }
    const kx = Math.cos(p[1] * rad)
    for (let i = 1; i < path.length; i++) {
      const [ax, ay, bx, by] = [(path[i - 1][0] - p[0]) * kx, path[i - 1][1] - p[1], (path[i][0] - p[0]) * kx, path[i][1] - p[1]]
      const len = (bx - ax) ** 2 + (by - ay) ** 2
      const t = len ? Math.max(0, Math.min(1, -(ax * (bx - ax) + ay * (by - ay)) / len)) : 0
      const d = Math.hypot(ax + t * (bx - ax), ay + t * (by - ay)) * 111.2
      if (d < best.d) best = { d, at: run[i - 1] + t * (run[i] - run[i - 1]) }
    }
    return best
  }
  const hits = LANDMARKS.flatMap((mark) => {
    if (mark.building) return []
    const a = near(mark.a)
    if (a.d > (mark.b ? 3.5 : mark.kind === 'view' ? 2.5 : 1.5)) return []
    if (!mark.b) return [{ mark, at: a.at, fit: a.d }]
    const b = near(mark.b)
    const between = Math.abs(b.at - a.at)
    const wide = mark.kind === 'tunnel' ? 0.17 : 0.3
    return b.d > 3.5 || Math.abs(between - mark.km!) > mark.km! * wide + 1.5 ? [] : [{ mark, at: Math.min(a.at, b.at), fit: a.d + b.d }]
  })
  // Der Basistunnel liegt fast genau unter dem alten. Gefahren wird der, dessen Portale besser passen.
  const loser = new Set(RIVALS.flatMap((pair) => {
    const both = pair.map((id) => hits.find((h) => h.mark.id === id)).filter((h) => h !== undefined)
    return both.length < 2 ? [] : [both.sort((x, y) => y.fit - x.fit)[0].mark.id]
  }))
  return hits.filter((h) => !loser.has(h.mark.id)).sort((x, y) => x.at - y.at).map(({ mark, at }) => ({ mark, at, ...(mark.kind === 'view' && SPOT[mark.id] ? { side: sideOf(path, run, at, SPOT[mark.id]) } : {}) }))
}
