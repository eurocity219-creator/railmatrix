/**
 * Schreibt shared/checked.ts aus den Prüfberichten von /api/proof. Aufruf: node scripts/checked.ts bericht1.json bericht2.json …
 * Jede Datei enthält die Antwort { total, list } einer Seite. Was nicht belegt ist, fehlt in der Liste und wird in der App nicht gezeigt.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { ALL_MARKS as LANDMARKS } from '../shared/landmarks.ts'
import { PLACES } from '../shared/places.ts'
import type { Proof } from '../server/proof.ts'

const all = process.argv.slice(2).flatMap((f) => (JSON.parse(readFileSync(f, 'utf8')) as { list: Proof[] }).list.map((x) => ({ ...x, total: JSON.parse(readFileSync(f, 'utf8')).total as number })))
const places = all.filter((x) => x.total === PLACES.length)
const marks = all.filter((x) => x.total === LANDMARKS.length)
if (places.length !== PLACES.length || marks.length !== LANDMARKS.length) throw new Error(`Unvollständig: ${places.length}/${PLACES.length} Orte, ${marks.length}/${LANDMARKS.length} Wahrzeichen`)

/** Was man vom Zug aus sieht, belegt kein Artikel. Die Seite rechnet die App selbst aus. */
const FROM_TRAIN = /sieht man|zu sehen|sichtbar|Blick|Fenster|fährt (?:der|die)|folgt|läuft|(?:süd|nörd|öst|west)lich|ufer|(?:land|meer|see)(?:seit|ein)|vom Zug|neben der|über der Strecke/i
/** Artikel, die das Ding selbst beschreiben und nicht die Gegend. Nur deren Koordinate taugt für links oder rechts. */
const OBJECT = new Set('traunsee kufstein tratzberg neusiedlersee hochosterwitz goettweig grimming schlossberg rheinfall thunersee matterhorn morteratsch walensee grandson aarburg pfalzgrafenstein starnbergersee wartburg marburg rudelsburg cochem banz gardasee borromeo comersee vesuv trasimeno assisi sacra pisa carcassonne bourget montblanc avignon tarascon montserrat almourol durham stmichael namur clerf roskilde melk hohensalzburg woerthersee hohenwerfen tornetrask lapporten vaettern are trollveggen mjosa haeme tallinn marienburg giewont stadion karlstejn decin schreckenstein strecno trencin rozsutec tatra balaton badacsony bled petrovaradin skadar peles tarnovo olymp bages bregenz'.split(' '))

const note = (id: string) => LANDMARKS.find((m) => m.id === id)!
const ids = (list: string[]) => list.join(' ').replace(/(.{150,170}) /g, '$1 \' +\n  \'')
// Bei Orten zählt nur der Satz. Der Tipp dazu wird gar nicht mehr gezeigt, denn Gehzeiten und Fahrpläne stehen in keinem Artikel.
const okPlaces = places.filter((x) => { const why = PLACES.find((p) => p.id === x.id)!.why; return x.lacks[0] !== 'Artikel' && !x.lacks.some((w) => why.includes(w)) }).map((x) => x.id)
const okMarks = marks.filter((x) => !x.lacks.length && !(note(x.id).kind === 'view' && FROM_TRAIN.test(note(x.id).note))).map((x) => x.id)
/** Artikel über den Ort oder Fluss statt über die Brücke */
const NOT_BRIDGE = new Set(['barmouth', 'lillebaelt', 'lyduvenai', 'znaim', 'morlaix', 'worochta', 'brusio'])
const spots = marks.filter((x) => x.at && (OBJECT.has(x.id) || (note(x.id).kind === 'bridge' && !NOT_BRIDGE.has(x.id) && (x.off ?? 0) > 0.35))).map((x) => `${x.id}: [${x.at!.map((n) => Number(n.toFixed(4))).join(', ')}]`)
writeFileSync(new URL('../shared/checked.ts', import.meta.url), `/**
 * Erzeugt von scripts/checked.ts, nicht von Hand ändern.
 * Belegt heißt: Alle Namen, Zahlen und Superlative unseres Satzes stehen im Wikipedia-Artikel dazu. Alles andere zeigt die App nicht.
 */
export const CHECKED_ON = '${new Date().toISOString().slice(0, 10)}'
const set = (s: string) => new Set(s.split(' '))
/** Orte, deren Satz belegt ist */
export const PLACE_OK = set('${ids(okPlaces)}')
/** Wahrzeichen, deren Satz belegt ist */
export const MARK_OK = set('${ids(okMarks)}')
/** Länge und Baujahr, die der Artikel nicht bestätigt */
export const KM_OPEN = set('${marks.filter((x) => x.km === false || (x.km === undefined && note(x.id).km)).map((x) => x.id).join(' ')}')
export const YEAR_OPEN = set('${marks.filter((x) => x.year === false || (x.year === undefined && note(x.id).year)).map((x) => x.id).join(' ')}')
/** Wahrzeichen ganz ohne Artikel: kein Beleg, also keine Anzeige */
export const NO_SOURCE = set('${marks.filter((x) => x.lacks[0] === 'Artikel').map((x) => x.id).join(' ')}')
/** [lon, lat] laut Artikel. Bei Brücken ersetzt das unseren Punkt, bei Aussichten zeigt es links oder rechts. */
export const SPOT: Record<string, [number, number]> = {
  ${spots.join(', ').replace(/(.{150,180}\]), /g, '$1,\n  ')},
}
`)
console.log(`Orte ${okPlaces.length}/${PLACES.length}, Wahrzeichen ${okMarks.length}/${LANDMARKS.length}, Seiten ${spots.length}`)
