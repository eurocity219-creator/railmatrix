/**
 * Ruhe und Familie an Bord: Wo ist der Bereich, was gilt dort, und was tun, wenn es laut ist?
 * Jede Zeile stammt von der genannten Seite, gelesen am 31.12.2026. Wo wir nichts Sicheres fanden, steht nichts.
 */
import { operatorInfo } from './operators.ts'
import type { Call, Coach, Formation, Line } from './types.ts'

type Two = { de: string; en: string }
export interface Zone { /** Kurz: Klasse und Wagen */ where: Two; rules: Two; source: { name: string; url: string } }
export interface Zones { quiet?: Zone; family?: Zone; /** Was hilft, wenn sich niemand daran hält */ loud?: Two & { link?: string } }
type Leg = { line: Pick<Line, 'name' | 'operator' | 'category' | 'mode'>; calls: Pick<Call, 'name' | 'country'>[] }

const z = (where: [string, string], rules: [string, string], name: string, url: string): Zone => ({ where: { de: where[0], en: where[1] }, rules: { de: rules[0], en: rules[1] }, source: { name, url } })

/** Über den Brenner fährt der neue Railjet mit neun Wagen und eigenen Nummern. */
export const newRailjet = (leg: Leg) => /^RJX?$/.test(leg.line.category) && leg.calls.some((c) => c.country === 'IT') && leg.calls.some((c) => /^(Innsbruck|Brenner|Kufstein)/.test(c.name))

const OEBB: [string, string] = ['ÖBB: Spezialabteile', 'https://www.oebb.at/de/reiseplanung-services/im-zug/spezialabteile']
const DB_KIDS: [string, string] = ['DB: Kleinkindabteil und Familienbereich', 'https://www.bahn.de/service/individuelle-reise/kinder/unterschied-kleinkindabteil-familienbereich']
const CD: [string, string] = ['ČD: Časté otázky', 'https://www.cd.cz/caste-otazky-a-odpovedi/__default.php']
const PKP: [string, string] = ['PKP Intercity: Strefa ciszy', 'https://www.intercity.pl/pl/site/dla-pasazera/3052/strefa-ciszy.html']
const DSB: [string, string] = ['DSB: Zones in the train', 'https://www.dsb.dk/en/all-about-the-journey/on-the-train/zones-in-the-train']

const OEBB_RULE: [string, string] = ['Leise sprechen oder flüstern, Handy auf lautlos, Musik nur leise mit Kopfhörern.', 'Speak softly or whisper, phone on silent, music only quietly with headphones.']
const PKP_RULE: [string, string] = ['Nicht telefonieren, höchstens flüstern, Geräte auf lautlos. Der Platz kostet nichts extra.', 'No phone calls, whisper at most, devices on silent. The seat costs nothing extra.']
const PLAY: [string, string] = ['Mit Kinderkino und Spieltischen. Hier darf es lauter sein.', 'With a children’s cinema and game tables. It can get louder here.']

const ICE: Zones = {
  quiet: z(['Im ICE in beiden Klassen, am Wagen angeschrieben', 'On ICE trains in both classes, marked on the car'], ['Keine Telefonate, keine Klingeltöne, keine laute Musik, auch nicht über Kopfhörer. Den Wagen zeigt die Wagenreihung im DB Navigator.', 'No phone calls, no ringtones, no loud music, not even through headphones. DB Navigator shows which car it is.'],
    'DB: Handy- und Ruhebereiche', 'https://www.bahn.de/service/zug/handy_u_ruhebereiche'),
  family: z(['2. Klasse, meist in der Zugmitte', '2nd class, usually mid-train'], ['Familienbereich für Kinder im Kindergarten- und Volksschulalter. Kleinkindabteil für 0 bis 5 Jahre. Beides kannst du reservieren.', 'Family area for children of kindergarten and primary school age. Toddler compartment for ages 0 to 5. You can reserve both.'], ...DB_KIDS),
}

/** Regeln je Bahn. `cat` ist die Gattung, `leg` die ganze Fahrt. */
function rules(leg: Leg): Zones | undefined {
  const cat = leg.line.category.toUpperCase()
  if (cat === 'ICE') return ICE
  const known = operatorInfo(leg.line)?.id
  // Railjets stehen in der Schweiz, in Deutschland und in Ungarn unter der dortigen Bahn, sind aber Züge der ÖBB
  const id = /^RJX?$/.test(cat) && known !== 'cd' && known !== 'regiojet' ? 'oebb' : known
  const inCz = leg.calls.some((c) => c.country === 'CZ')
  if (id === 'oebb') {
    const loud = { de: 'Öffne im Zug-WLAN railnet.oebb.at und melde dort „Störung Ruhezone“. Das geht direkt ans Zugteam. Den Knopf gibt es nicht in jedem Zug, sonst frag das Personal.', en: 'On the train’s Wi-Fi, open railnet.oebb.at and report “Störung Ruhezone”. It goes straight to the crew. Not every train has this button. If yours doesn’t, ask the staff.', link: 'https://railnet.oebb.at' }
    if (/^RJX?$/.test(cat)) {
      // Neue Railjets und die blauen der ČD zählen anders. Dort nennen wir keine Wagennummer.
      const other = newRailjet(leg) || inCz
      return {
        quiet: other ? z(['Eigener Bereich, am Wagen angeschrieben', 'Separate area, marked on the car'], OEBB_RULE, ...OEBB)
          : z(['2. Klasse: Wagen 23 oder 33\n1. Klasse: Wagen 27 oder 37', '2nd class: car 23 or 33\n1st class: car 27 or 37'], [`${OEBB_RULE[0]} In der 1. Klasse hat sie nicht jeder Railjet, und im neuen Railjet sind es andere Wagen.`, `${OEBB_RULE[1]} In 1st class not every Railjet has one, and the new Railjet numbers its cars differently.`], ...OEBB),
        family: other ? z(['2. Klasse, am Wagen angeschrieben', '2nd class, marked on the car'], ['Hier darf es lauter sein.', 'It can get louder here.'], ...OEBB)
          : z(['2. Klasse: Wagen 21 oder 31', '2nd class: car 21 or 31'], PLAY, ...OEBB),
        loud,
      }
    }
    if (/^(EC|IC)$/.test(cat)) return { family: z(['Oft ein Kleinkindabteil in der 2. Klasse', 'Often a toddler compartment in 2nd class'], ['6 Plätze, nur für Familien. Du kannst sie reservieren.', '6 seats, for families only. You can reserve them.'], ...OEBB) }
    return undefined
  }
  if (id === 'db' && /^(IC|EC|ECE)$/.test(cat)) return { family: z(['In vielen Zügen, am Wagen angeschrieben', 'On many trains, marked on the car'], [ICE.family!.rules.de, ICE.family!.rules.en], ...DB_KIDS) }
  if (id === 'cd') {
    const loud = { de: 'Sag dem Zugpersonal Bescheid. Es soll laut ČD freundlich an die Ruhe erinnern und kann andere Plätze anbieten.', en: 'Tell the crew. ČD asks them to remind people politely, and they can offer other seats.' }
    const rule: [string, string] = ['Die ČD setzt auf Rücksicht. Eine Strafe gibt es nicht.', 'ČD relies on people being considerate. There is no fine.']
    if (cat === 'SC') return { quiet: z(['Wagen 1', 'Car 1'], rule, ...CD), loud }
    if (/^RJX?$/.test(cat)) return { quiet: z(['In einem der beiden Endwagen', 'In one of the two end cars'], rule, ...CD), family: z(['Wagen 21', 'Car 21'], PLAY, 'ČD: railjet', 'https://www.cd.cz/nase-vlaky/railjet/railjet/-25858/'), loud }
    return undefined
  }
  if (id === 'sbb' && cat === 'IC') return {
    quiet: z(['Nur in der 1. Klasse', 'Only in 1st class'], ['Nicht jeder InterCity hat sie. Hier wird auch nicht geredet. In der 2. Klasse gibt es bei der SBB keine Ruhezone.', 'Not every InterCity has one. No talking here either. SBB has no quiet zone in 2nd class.'], 'Beobachter: Ruheabteile der SBB', 'https://www.beobachter.ch/gesellschaft/bielerin-fordert-ruheabteile-in-der-2-klasse-915026'),
    // IC 2, 5, 21 und 51 fahren ohne Oberdeck
    family: /^IC ?(2|5|21|51)$/.test(leg.line.name) ? undefined : z(['Doppelstockzug: Oberdeck im Steuerwagen', 'Double-deck train: upper deck of the end car'], ['In allen Doppelstock-InterCitys, mit Spielplatz. Kinderwagen stehen unten. Reservieren kostet 5 Franken.', 'On all double-deck InterCity trains, with a playground. Prams go downstairs. A reservation costs 5 francs.'], 'SBB: Mit Kindern im Zug', 'https://www.sbb.ch/de/reiseinformationen/individuelle-beduerfnisse/reisen-mit-kindern/zug-kinder.html'),
  }
  if (id === 'tgv') return {
    quiet: z(['1. Klasse, nur in manchen Zügen', '1st class, only on some trains'], ['Der Espace Calme kostet nichts extra. Wähle ihn beim Buchen.', 'The Espace Calme costs nothing extra. Choose it when you book.'], 'SNCF Connect: TGV INOUI', 'https://www.sncf-connect.com/fr-be/article/prenez-le-train-avec-tgv-inoui'),
    family: z(['2. Klasse, am Wochenende und in den Ferien', '2nd class, at weekends and in school holidays'], ['Wähle den Espace Famille gratis beim Buchen. Ein Wickeltisch ist in der Nähe.', 'Choose the Espace Famille for free when you book. A changing table is nearby.'], 'SNCF Voyageurs: Services à bord', 'https://www.sncf-voyageurs.com/fr/voyagez-avec-nous/en-france/tgv-inoui/vos-services-a-bord/'),
  }
  if (id === 'frecce' && cat === 'FR') return { quiet: z(['Business: Wagen 2, im Frecciarossa 500 Wagen 1', 'Business: car 2, on the Frecciarossa 500 car 1'], ['Der Bereich heißt Area Silenzio. Wähle ihn beim Buchen.', 'It is called Area Silenzio. Choose it when you book.'], 'Trenitalia: Business', 'https://www.trenitalia.com/it/frecciarossa/livelli-di-servizio/livello-business.html') }
  if (id === 'pkp-eip') return { quiet: z(['2. Klasse: Wagen 7', '2nd class: car 7'], PKP_RULE, ...PKP) }
  if (id === 'pkp-ic') return { quiet: z(['In Zügen PesaDART und Flirt: Teil von Wagen 8', 'On PesaDART and Flirt trains: part of car 8'], PKP_RULE, ...PKP) }
  if (id === 'ns' && /^(IC|ICD|INTERCITY)/.test(cat)) return { quiet: z(['In den meisten Intercitys, Zeichen „Stilte“', 'On most Intercity trains, look for “Stilte”'], ['Hier wird nicht gesprochen. Im neuen Intercity leuchtet der Bereich lila.', 'No talking here. On the new Intercity the area is lit in purple.'], 'Treinreiziger: Stiltezone', 'https://www.treinreiziger.nl/nieuwe-intercitys-krijgt-stilte-stickers-omdat-kleurzones-niet-duidelijk-zijn/') }
  if (id === 'renfe-long' && /^(AVE|EUROMED)$/.test(cat) && !leg.calls.some((c) => c.country === 'FR')) return { quiet: z(['Eigener Wagen, Klasse Estándar', 'A car of its own, Estándar class'], ['Der Coche en Silencio kostet nichts extra. Nicht telefonieren, leise reden. Erst ab 14 Jahren, keine Tiere.', 'The Coche en Silencio costs nothing extra. No phone calls, speak softly. Ages 14 and up, no pets.'], 'Renfe: Coche en Silencio', 'https://www.renfe.com/es/ca/viatjar/el-viatge/a-bord/coche-en-silencio') }
  if (id === 'dsb' && !/suburban|regional/.test(leg.line.mode)) return {
    quiet: z(['Eigene Zone, auch in der 1. Klasse', 'Separate zone, also in 1st class'], ['Alle Geräte auf lautlos, Gespräche nur in den anderen Zonen. Keine Tiere.', 'All devices on silent, conversations only in the other zones. No pets.'], ...DSB),
    family: z(['Eigene Zone', 'Separate zone'], ['Für alle, die mit Kindern reisen. Keine Tiere.', 'For everyone travelling with children. No pets.'], ...DSB),
  }
  if (id === 'sj' && /nord/i.test(leg.line.operator ?? '')) return { family: z(['Eigener Wagen in allen Fernzügen', 'A car of its own on all long-distance trains'], ['Mit Spielzimmer.', 'With a playroom.'], 'SJ NORD: Family', 'https://www.sj.no/en/family/') }
  if (id === 'sj' && leg.line.mode === 'highspeed') return { quiet: z(['Klasse „2 klass Lugn“', 'Class “2 klass Lugn”'], ['Leise Gespräche sind erlaubt. Ganz stille Abteile hat SJ abgeschafft.', 'Quiet conversations are allowed. SJ no longer has fully silent compartments.'], 'TV4: Tyst avdelning', 'https://www.tv4.se/artikel/4SUAGB7UrWdrgwxYfS5v9t/sista-taget-med-tyst-avdelning-har-laemnat-perrongen') }
  if (id === 'lner') return { quiet: z(['Wagen H, im InterCity 225 Wagen B', 'Coach H, on InterCity 225 coach B'], ['Nur in Zügen mit 9 Wagen. Zum Telefonieren in den Vorraum gehen.', 'Only on 9-car trains. Step out to the end of the coach for phone calls.'], 'LNER: Quieter coach', 'https://www.lner.co.uk/our-trains/quiet-coach/') }
  if (id === 'regiojet') return { family: z(['Abteil in der Klasse Standard', 'Compartment in Standard class'], ['Für Reisende mit Kindern bis 6 Jahre.', 'For travellers with children up to 6.'], 'RegioJet: Beförderungsbedingungen', 'https://md.gov.cz/getattachment/Dokumenty/Ministerstvo/Prepravni-a-tarifni-vestnik/Prepravni-a-tarifni-vestniky-2023/Prepravni-a-tarifni-vestnik-3-2023/SPP_RegioJet.pdf.aspx') }
  return undefined
}

/** Finnland nennt den Bereich beim Angebot, die Schweiz als Art des Wagens */
export const hasZone = (c: Coach, what: 'quiet' | 'family') => c.type.toLowerCase() === what || c.offers.some((o) => o.toLowerCase() === what)
/** Wagen, die heute laut Bahn einen Bereich haben */
const today = (f: Formation | undefined, what: 'quiet' | 'family') => (!f || f.planned ? [] : [...new Set(f.coaches.filter((c) => !c.closed && c.number && hasZone(c, what)).map((c) => c.number!))].sort((a, b) => Number(a) - Number(b)))

export function zonesOf(leg: Leg, f?: Formation): Zones & { today: { quiet: string[]; family: string[] } } {
  return { ...rules(leg), today: { quiet: today(f, 'quiet'), family: today(f, 'family') } }
}
