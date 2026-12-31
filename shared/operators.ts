/** Was gilt bei welcher Bahn? Jede Aussage zu Gepäck und Reservierung mit Quelle und Lesedatum. */
import type { Line } from './types.ts'

export type SeatRule = 'must' | 'can' | 'none' | 'unknown'

export interface OperatorInfo {
  id: string; name: string
  /** ISO countries where it runs */
  lands: string[]
  /** matched against line.operator + ' ' + line.name, case-insensitive */
  match: RegExp
  /** optional: only for these categories (line.category), e.g. /^(TGV|INOUI)$/i */
  cat?: RegExp
  site: string
  /** seat reservation with a normal ticket */
  seat: SeatRule
  /** Interrail/Eurail: ok = pass is enough, fee = pass plus paid reservation, no = pass not valid */
  pass?: 'ok' | 'fee' | 'no'
  bag?: { limited: boolean; de: string; en: string }
  /** something to know before boarding */
  before?: { de: string; en: string; /** be there this many minutes early */ minutes?: number }
  /** one short friendly sentence who this is */
  about: { de: string; en: string }
  source?: { name: string; url: string }; checked?: string
}

/** Wortgrenzen, die auch Ö, Č und Ž verstehen */
const w = (words: string) => new RegExp(`(?<![\\p{L}\\d])(?:${words})(?!\\p{L})`, 'iu')
const read = (name: string, url: string) => ({ source: { name, url }, checked: '31.12.2026' })

type Extra = Partial<Pick<OperatorInfo, 'cat' | 'pass' | 'bag' | 'before' | 'source' | 'checked'>>
const op = (id: string, name: string, lands: string, match: RegExp, site: string, seat: SeatRule, de: string, en: string, extra: Extra = {}): OperatorInfo =>
  ({ id, name, lands: lands.split(' '), match, site, seat, about: { de, en }, ...extra })

const OEBB_BAG: Extra = {
  bag: { limited: true, de: 'So viel du selbst tragen und verstauen kannst. Jedes Stück höchstens 90 × 60 × 40 cm, kein Gewichtslimit.', en: 'As much as you can carry and stow yourself. Each piece max 90 × 60 × 40 cm, no weight limit.' },
  ...read('ÖBB: Gepäck im Zug', 'https://www.oebb.at/de/reiseplanung-services/im-zug/gepaeck-im-zug'),
}
const RENFE_SITE = 'https://www.renfe.com'
const RENFE_BAG = read('Renfe: Luggage', 'https://www.renfe.com/es/en/travel/informacion-util/luggage/politica-de-equipajes')
const PKP_SITE = 'https://www.intercity.pl'
const PKP_RULES = read('PKP Intercity: Regulamin przewozu', 'https://www.intercity.pl/pl/dokumenty/Przepisy%20i%20taryfy/Regulamin_przewozu_pociagami_PKP_Intercity_Tekst_ujednolicony_obowiazujacy_od_12.09.2026.pdf')
const PKP = w('PKP Intercity|PKP IC|PKPIC')

export const OPERATORS: OperatorInfo[] = [
  // Besondere Züge zuerst, erst danach die Staatsbahnen
  op('eurostar', 'Eurostar', 'GB FR BE NL DE', w('eurostar|thalys|EST'), 'https://www.eurostar.com', 'unknown',
    'Schnellzug zwischen London, Paris, Brüssel und Amsterdam, früher auch als Thalys unterwegs.', 'Fast train linking London, Paris, Brussels and Amsterdam. Thalys is now part of it.', {
      pass: 'fee',
      bag: { limited: true, de: '2 Gepäckstücke + Handgepäck (Premier 3, Kinder 1). Länge bis 85 cm nach/von London, sonst 75 cm.', en: '2 bags + 1 hand bag (Premier 3, children 1). Max length 85 cm to/from London, 75 cm on other routes.' },
      before: { de: 'London: Pass- und Gepäckkontrolle, komm 45–90 Min. früher. Ohne London reichen meist 20 Min., ab Paris 30.', en: 'London trips have passport and bag checks: come 45–90 min early. Other routes: 20 min, from Paris 30.' },
      ...read('Eurostar: Luggage', 'https://www.eurostar.com/uk-en/travel-info/travel-planning/luggage'),
    }),
  op('ouigo-es', 'OUIGO España', 'ES', w('ouigo (?:espa[ñn]a|spain)'), 'https://www.ouigo.com/es', 'unknown',
    'Günstiger Schnellzug in Spanien, eine Tochter der französischen Bahn.', 'Low-cost fast train in Spain, run by the French railway.', { pass: 'no' }),
  op('ouigo', 'OUIGO', 'FR', w('ouigo'), 'https://www.ouigo.com', 'unknown',
    'Der günstige TGV der französischen Bahn, Extras kosten dazu.', 'The French low-cost fast train. Extras cost more.', {
      pass: 'no',
      bag: { limited: true, de: 'Frei: Kabinentasche 55×35×25 und kleine Tasche 40×30×15 cm. Großes Gepäck extra: 5 € online, 20 € am Bahnhof.', en: 'Free: a 55×35×25 cm cabin bag and a 40×30×15 cm small bag. A big bag costs €5 online, €20 at the station.' },
      ...read('OUIGO: Luggage', 'https://www.ouigo.com/fr-en/packs-et-options/bagages'),
    }),
  op('lyria', 'TGV Lyria', 'FR CH', w('lyria'), 'https://www.tgv-lyria.com', 'unknown',
    'Schnellzug zwischen der Schweiz und Frankreich.', 'Fast train between Switzerland and France.', { pass: 'fee' }),
  op('iryo', 'iryo', 'ES', w('iryo'), 'https://iryo.eu', 'unknown',
    'Privater Schnellzug in Spanien.', 'A private high-speed train company in Spain.', {
      pass: 'no',
      bag: { limited: true, de: 'Maximale Maße: kleine Tasche 36×27×15, Kabinenkoffer 55×35×25, großer Koffer 70×55×35 cm. Keine E-Scooter.', en: 'Max sizes: small bag 36×27×15, cabin case 55×35×25, large case 70×55×35 cm. No e-scooters.' },
      ...read('iryo: Baggage FAQ', 'https://iryo.eu/en/travel/frequent-questions/baggage'),
    }),
  op('avlo', 'AVLO', 'ES', w('avlo'), RENFE_SITE, 'unknown',
    'Der günstige Schnellzug von Renfe.', "Renfe's low-cost high-speed train.", {
      pass: 'no',
      bag: { limited: true, de: 'Frei: Koffer 55×35×25 und Tasche 36×27×25 cm. Großes Stück bis 85×60×35 cm: 10 € beim Kauf, 15 € später.', en: 'Free: a 55×35×25 cm case and a 36×27×25 cm bag. A larger one (85×60×35 cm) is €10 with ticket, €15 later.' },
      ...RENFE_BAG,
    }),
  op('nightjet', 'ÖBB Nightjet', 'AT DE CH IT NL BE FR', w('nightjet|NJ'), 'https://www.nightjet.com', 'unknown',
    'Der Nachtzug der ÖBB mit Sitz-, Liege- und Schlafwagen.', 'Austrian night train with seats, couchettes and sleeper cabins.', { pass: 'fee' }),
  op('europeansleeper', 'European Sleeper', 'BE NL DE CZ FR IT', w('european sleeper'), 'https://www.europeansleeper.eu', 'must',
    'Privater Nachtzug quer durch Europa.', 'A private night train across Europe.', {
      pass: 'fee',
      bag: { limited: false, de: 'Kein Gewichtslimit. Empfohlen: ein Koffer oder Rucksack plus kleine Tasche. Du musst alles selbst tragen.', en: 'No weight limit. Advised: one suitcase or backpack plus a daypack. You must carry it yourself.' },
      before: { de: 'Sei 30 Min. früher da. In den Niederlanden brauchst du dein Ticket für die Sperre am Bahnsteig.', en: 'Arrive 30 minutes early. In the Netherlands you scan your ticket at the station gates.', minutes: 30 },
      ...read('European Sleeper: FAQ', 'https://www.europeansleeper.eu/faq'),
    }),
  op('caledonian', 'Caledonian Sleeper', 'GB', w('caledonian'), 'https://www.sleeper.scot', 'unknown',
    'Nachtzug zwischen London und Schottland.', 'Night train between London and Scotland.', { pass: 'fee' }),
  op('flixtrain', 'FlixTrain', 'DE', w('flixtrain|flix|FLX'), 'https://www.flixtrain.com', 'unknown',
    'Günstiger privater Fernzug von Flix. Interrail gilt nicht.', 'Low-cost private train by Flix. Rail passes are not valid.', {
      pass: 'no',
      bag: { limited: true, de: 'Frei: Rucksack 7 kg (30×18×42 cm) und Koffer 10 kg (40×21×55 cm). Extra gegen Gebühr: 20 kg, 50×30×80 cm.', en: 'Free: a 7 kg bag (30×18×42 cm) and a 10 kg case (40×21×55 cm). One extra for a fee: 20 kg, 50×30×80 cm.' },
      ...read('FlixTrain: Luggage', 'https://www.flixtrain.com/service/luggage'),
    }),
  op('snalltaget', 'Snälltåget', 'SE DK DE AT', w('snälltåget'), 'https://www.snalltaget.se', 'unknown',
    'Privater Fernzug und Nachtzug aus Schweden.', 'A private Swedish day and night train.', {
      pass: 'fee',
      bag: { limited: true, de: '2 Gepäckstücke bis je 55×45×25 cm plus eine kleine Tasche. Mehr nur mit aufgegebenem Gepäck oder Privatabteil.', en: '2 bags up to 55×45×25 cm each plus a small item. More only as paid checked bags or in a private compartment.' },
      ...read('Snälltåget: Luggage', 'https://www.snalltaget.se/en/luggage'),
    }),
  op('westbahn', 'WESTbahn', 'AT DE', w('westbahn|WB'), 'https://westbahn.at', 'can',
    'Private Bahn, vor allem auf der Strecke Wien–Salzburg.', 'A private Austrian train company, mainly Vienna–Salzburg.', {
      bag: { limited: true, de: 'Über 2 Stücke, ein Stück über 20 kg oder Länge+Breite+Höhe über 250 cm: 5 € Zuschlag.', en: 'A €5 fee applies for over 2 bags, a bag over 20 kg, or length+width+height over 250 cm.' },
      ...read('WESTbahn: Luggage', 'https://westbahn.at/en/news/taking-luggage-on-our-trains/'),
    }),
  op('regiojet', 'RegioJet', 'CZ SK AT HU PL HR UA', w('regiojet|RJCZ'), 'https://regiojet.com', 'unknown',
    'Private tschechische Bahn mit Service am Platz.', 'A private Czech company with at-seat service.'),
  op('leoexpress', 'Leo Express', 'CZ SK PL', w('leo ?express'), 'https://www.leoexpress.com', 'unknown',
    'Private tschechische Bahn.', 'A private Czech train company.'),
  op('trenitalia-fr', 'Trenitalia France', 'FR IT', w('trenitalia france'), 'https://www.trenitalia.com', 'unknown',
    'Italiens Schnellzug auf französischen Strecken.', "Italy's high-speed train on French routes.", { pass: 'fee' }),
  op('italo', 'Italo', 'IT', w('italo|NTV'), 'https://www.italotreno.com', 'unknown',
    'Privater Schnellzug in Italien. Interrail gilt nicht.', 'Private high-speed train in Italy. Rail passes are not valid.', {
      pass: 'no',
      bag: { limited: true, de: 'Anzahl frei. In Smart bis 75×53×30 cm ohne Aufpreis. Keine normalen Fahrräder.', en: 'No limit on the number. In Smart class up to 75×53×30 cm is free. No regular bicycles.' },
      ...read('Italo: Luggage', 'https://www.italotreno.com/en/the-train/luggage'),
    }),

  // Frankreich
  op('tgv', 'TGV INOUI', 'FR', w('SNCF|TGV|INOUI'), 'https://www.sncf-voyageurs.com', 'unknown',
    'Der Hochgeschwindigkeitszug der französischen Bahn.', "The French railway's high-speed train.", {
      cat: /^(TGV|INOUI)$/i, pass: 'fee',
      bag: { limited: true, de: '2 Koffer bis 70×90×50 cm + Tasche 40×30×15 cm, mit Name und Handynummer. Sonst ab 50 € Strafe.', en: '2 bags up to 70×90×50 cm + 1 small 40×30×15 cm, tagged with name and phone. Fines start at €50.' },
      ...read('SNCF Voyageurs: Luggage', 'https://www.sncf-voyageurs.com/en/travel-with-us/in-france/tgv-inoui/luggage/'),
    }),
  op('intercites', 'SNCF Intercités', 'FR', w('SNCF|intercit[ée]s'), 'https://www.sncf-voyageurs.com', 'unknown',
    'Klassische Fernzüge in Frankreich.', 'Classic long-distance trains in France.', { cat: /^(IC|INTERCIT[ÉE]S)$/i }),
  op('ter', 'TER', 'FR', w('TER'), 'https://www.sncf-voyageurs.com', 'none',
    'Regionalzüge in Frankreich, einfach einsteigen.', 'French regional trains. No seat booking, just hop on.', { cat: /^TER$/i, pass: 'ok' }),
  op('sncf', 'SNCF', 'FR', w('SNCF|transilien'), 'https://www.sncf-voyageurs.com', 'unknown',
    'Die französische Staatsbahn.', 'The French national railway.'),

  // Spanien und Portugal
  op('renfe-long', 'Renfe AVE / Alvia / Avant', 'ES FR', w('renfe|AVE|alvia|avant'), RENFE_SITE, 'unknown',
    'Schnell- und Fernzüge der spanischen Staatsbahn.', "Spain's national high-speed and long-distance trains.", {
      cat: /^(AVE|ALVIA|AVANT|EUROMED|INTERCITY)$/i, pass: 'fee',
      bag: { limited: true, de: 'Bis 3 Stücke, zusammen max. 25 kg oder 290 cm. Jedes höchstens 85×55×35 cm.', en: 'Up to 3 pieces, together max 25 kg or 290 cm. Each one at most 85×55×35 cm.' },
      ...RENFE_BAG,
    }),
  op('renfe', 'Renfe Regional / Cercanías', 'ES', w('renfe|rodalies|cercan[íi]as'), RENFE_SITE, 'unknown',
    'Regional- und Vorortzüge in Spanien.', 'Regional and commuter trains in Spain.', { pass: 'ok' }),
  op('cp-long', 'CP Alfa Pendular / Intercidades', 'PT', w('comboios de portugal|CP'), 'https://www.cp.pt', 'unknown',
    'Fernzüge der portugiesischen Bahn.', "Portugal's long-distance trains.", { cat: /^(AP|IC)$/i, pass: 'fee' }),
  op('cp', 'CP', 'PT ES', w('comboios de portugal|CP'), 'https://www.cp.pt', 'none',
    'Die portugiesische Staatsbahn.', 'The Portuguese national railway.', { pass: 'ok' }),
  op('fertagus', 'Fertagus', 'PT', w('fertagus'), 'https://www.fertagus.pt', 'none',
    'Vorortzug von Lissabon über die große Tejo-Brücke.', "Lisbon commuter train across the big river bridge."),

  // Italien
  op('frecce', 'Trenitalia Frecce', 'IT', w('trenitalia|TI|frecciarossa|frecciargento|frecciabianca|FR|FA|FB'), 'https://www.trenitalia.com', 'unknown',
    'Die schnellen „Pfeil“-Züge der italienischen Bahn.', "Italy's fast “Frecce” (arrow) trains.", { cat: /^(FR|FA|FB|FRECCIAROSSA|FRECCIARGENTO|FRECCIABIANCA)$/i, pass: 'fee' }),
  op('trenitalia-ic', 'Trenitalia Intercity', 'IT', w('trenitalia|TI'), 'https://www.trenitalia.com', 'unknown',
    'Fernzüge der italienischen Bahn, auch über Nacht.', "Italy's long-distance trains, some overnight.", { cat: /^(IC|ICN|EC|EN)$/i, pass: 'fee' }),
  op('trenord', 'Trenord', 'IT CH', w('trenord|TN'), 'https://www.trenord.it', 'none',
    'Regionalzüge rund um Mailand und in der Lombardei.', 'Regional trains around Milan and Lombardy.', { pass: 'ok' }),
  op('trenitalia', 'Trenitalia Regionale', 'IT', w('trenitalia|TI'), 'https://www.trenitalia.com', 'none',
    'Regionalzüge in Italien. Papierticket vor dem Einsteigen entwerten.', 'Italian regional trains. Stamp a paper ticket before boarding.', { pass: 'ok' }),

  // Österreich, Ungarn, Tschechien, Slowakei
  op('oebb', 'ÖBB Fernverkehr', 'AT DE CH IT HU CZ SI', w('ÖBB|OEBB'), 'https://www.oebb.at', 'can',
    'Fernzüge der österreichischen Bahn, zum Beispiel der Railjet.', "Austria's long-distance trains, such as the Railjet.", { cat: /^(RJX?|IC|EC|D|EN|ICE)$/i, pass: 'ok', ...OEBB_BAG }),
  op('oebb-regional', 'ÖBB Nahverkehr', 'AT', w('ÖBB|OEBB'), 'https://www.oebb.at', 'none',
    'Regional- und S-Bahn-Züge in Österreich.', 'Austrian regional and city trains. Just hop on.', { pass: 'ok', ...OEBB_BAG }),
  op('gysev', 'GYSEV / Raaberbahn', 'HU AT', w('GYSEV|raaberbahn|raab'), 'https://www.gysev.hu', 'unknown',
    'Österreichisch-ungarische Bahn im Grenzgebiet.', 'A Hungarian-Austrian railway near the border.', { pass: 'ok' }),
  op('mav', 'MÁV', 'HU', w('MÁV(?:-START)?|MAV'), 'https://www.mavcsoport.hu', 'unknown',
    'Die ungarische Staatsbahn.', 'The Hungarian national railway.', { pass: 'ok' }),
  op('cd', 'ČD', 'CZ AT DE SK PL', w('ČD|České dráhy'), 'https://www.cd.cz', 'can',
    'Die tschechische Staatsbahn.', 'The Czech national railway.', { pass: 'ok' }),
  op('zssk', 'ZSSK', 'SK CZ', w('ZSSK|železničná spoločnosť|slovensko'), 'https://www.zssk.sk', 'unknown',
    'Die slowakische Staatsbahn.', 'The Slovak national railway.', { pass: 'ok' }),

  // Polen
  op('pkp-eip', 'PKP Intercity EIP (Pendolino)', 'PL', w('PKP|EIP'), PKP_SITE, 'must',
    'Polens schnellster Zug. Ticket nur mit Sitzplatz.', "Poland's fastest train. Every ticket needs a seat.", { cat: /^EIP$/i, pass: 'fee', ...PKP_RULES }),
  op('pkp-eic', 'PKP Intercity EIC', 'PL', w('PKP|EIC'), PKP_SITE, 'can',
    'Komfortabler Fernzug in Polen.', 'A comfortable long-distance train in Poland.', { cat: /^EIC$/i, ...PKP_RULES }),
  op('pkp-tlk', 'PKP Intercity TLK', 'PL', w('PKP|TLK'), PKP_SITE, 'can',
    'Günstiger Fernzug in Polen.', 'A budget long-distance train in Poland.', { cat: /^TLK$/i, ...PKP_RULES }),
  op('pkp-ic', 'PKP Intercity IC', 'PL', PKP, PKP_SITE, 'unknown',
    'Fernzug in Polen.', 'A long-distance train in Poland.', {
      cat: /^IC$/i, ...PKP_RULES,
      before: { de: 'Manche IC-Züge brauchen eine Reservierung, andere nicht. Schau beim Zug im Fahrplan nach.', en: 'Some IC trains require a seat reservation, some do not. Check the timetable for your train.' },
    }),
  op('pkp', 'PKP Intercity', 'PL DE CZ AT', PKP, PKP_SITE, 'unknown',
    'Polens Fernverkehrsbahn.', "Poland's long-distance railway."),
  op('polregio', 'Polregio', 'PL', w('polregio|przewozy regionalne'), 'https://polregio.pl', 'none',
    'Regionalzüge in ganz Polen.', 'Regional trains all over Poland.', { pass: 'ok' }),
  op('mazowieckie', 'Koleje Mazowieckie', 'PL', w('koleje mazowieckie|KM'), 'https://www.mazowieckie.com.pl', 'none',
    'Regionalzüge rund um Warschau.', 'Regional trains around Warsaw.'),
  op('pl-regional', 'Polnische Regionalbahn', 'PL', w('koleje (?:śląskie|dolnośląskie|wielkopolskie|małopolskie)|łódzka kolej|SKM|szybka kolej miejska|arriva RP'), 'https://portalpasazera.pl', 'none',
    'Regionale Bahn in Polen.', 'A local Polish railway.'),

  // Deutschland
  op('db', 'DB Fernverkehr', 'DE AT CH NL BE FR DK', w('DB|deutsche bahn'), 'https://www.bahn.de', 'can',
    'Fernzüge der Deutschen Bahn, zum Beispiel der ICE.', "Germany's long-distance trains, such as the ICE.", { cat: /^(ICE|IC|EC|ECE)$/i, pass: 'ok' }),
  op('db-regio', 'DB Regio / S-Bahn', 'DE', w('DB|deutsche bahn|S-Bahn'), 'https://www.bahn.de', 'none',
    'Regional- und S-Bahnen in Deutschland.', 'German regional and city trains. Just hop on.', { pass: 'ok' }),
  op('de-private', 'Private Regionalbahn', 'DE', w('metronom|agilis|erixx|odeg|ostdeutsche eisenbahn|national express|transdev|go-ahead(?! nord)|vias|nordwestbahn|bayerische regiobahn|BRB|vlexx|abellio|eurobahn|länderbahn|alex|trilex|enno|AKN|hessische landesbahn|HLB|SWEG|cantus|erfurter bahn|mitteldeutsche regiobahn'), 'https://www.bahn.de', 'none',
    'Private Regionalbahn in Deutschland.', 'A private regional train company in Germany.'),

  // Schweiz
  op('bls', 'BLS', 'CH IT', w('BLS'), 'https://www.bls.ch', 'none',
    'Schweizer Bahn rund um Bern und am Lötschberg.', 'Swiss railway around Bern and the Lötschberg line.', { pass: 'ok' }),
  op('sob', 'SOB', 'CH', w('SOB|südostbahn'), 'https://www.sob.ch', 'none',
    'Schweizer Südostbahn, zum Beispiel am alten Gotthard.', 'Swiss Southeast Railway, including the old Gotthard route.', { pass: 'ok' }),
  op('rhb', 'Rhätische Bahn', 'CH IT', w('RhB|rhätische'), 'https://www.rhb.ch', 'unknown',
    'Schmalspurbahn durch Graubünden, bekannt für die Bernina.', 'Scenic mountain railway in Graubünden, famous for the Bernina.', { pass: 'ok' }),
  op('mgb', 'Matterhorn Gotthard Bahn', 'CH', w('MGB|matterhorn'), 'https://www.matterhorngotthardbahn.ch', 'unknown',
    'Bergbahn nach Zermatt und über die Alpenpässe.', 'Mountain railway to Zermatt and across Alpine passes.', { pass: 'ok' }),
  op('sbb', 'SBB', 'CH DE IT FR AT', w('SBB|CFF|FFS|thurbo'), 'https://www.sbb.ch', 'can',
    'Die Schweizer Bundesbahnen.', 'The Swiss national railway.', { pass: 'ok' }),

  // Benelux
  op('ns', 'NS', 'NL BE DE', w('NS|nederlandse spoorwegen'), 'https://www.ns.nl', 'none',
    'Die niederländische Bahn.', 'The Dutch national railway.', { pass: 'ok' }),
  op('arriva-nl', 'Arriva', 'NL', /^arriva(?! (?:RP|rail london))/i, 'https://www.arriva.nl', 'none',
    'Private Regionalzüge in den Niederlanden.', 'Private regional trains in the Netherlands.', { pass: 'ok' }),
  op('sncb', 'SNCB / NMBS', 'BE', w('SNCB|NMBS'), 'https://www.belgiantrain.be', 'none',
    'Die belgische Bahn.', 'The Belgian national railway.', { pass: 'ok' }),
  op('cfl', 'CFL', 'LU', w('CFL'), 'https://www.cfl.lu', 'none',
    'Die luxemburgische Bahn.', 'The Luxembourg national railway.', { pass: 'ok' }),

  // Norden und Baltikum
  op('dsb', 'DSB', 'DK DE SE', w('DSB'), 'https://www.dsb.dk', 'can',
    'Die dänische Staatsbahn.', 'The Danish national railway.', { pass: 'ok' }),
  op('goahead-nordic', 'Go-Ahead Nordic', 'NO', w('go-?ahead nord(?:ic)?|GA'), 'https://go-aheadnordic.no', 'unknown',
    'Private Bahn in Südnorwegen.', 'A private railway in southern Norway.', { pass: 'ok' }),
  op('vy', 'Vy', 'NO SE', w('vy|vygruppen'), 'https://www.vy.no', 'unknown',
    'Die norwegische Bahn.', "Norway's national train company.", { pass: 'ok' }),
  op('sj', 'SJ', 'SE NO DK DE', w('SJ'), 'https://www.sj.se', 'unknown',
    'Die schwedische Bahn.', 'The Swedish national train company.', {
      bag: { limited: true, de: '2 Gepäckstücke bis je 80×50×35 cm und 20 kg, kleines Handgepäck und ein Sonderstück.', en: '2 bags up to 80×50×35 cm and 20 kg each, a small hand bag and one special item.' },
      ...read('SJ: Luggage rules', 'https://www.sj.se/en/about-sj/terms-and-conditions/luggage-rules'),
    }),
  op('oresundstag', 'Öresundståg', 'SE DK', w('öresundståg|ÖTÅG'), 'https://www.oresundstag.se', 'none',
    'Regionalzug über die Brücke zwischen Schweden und Dänemark.', 'Regional train over the bridge between Sweden and Denmark.', { pass: 'ok' }),
  op('malartag', 'Mälartåg', 'SE', w('mälartåg'), 'https://malartag.se', 'none',
    'Regionalzüge rund um Stockholm.', 'Regional trains around Stockholm.'),
  op('norrtag', 'Norrtåg', 'SE NO', w('norrtåg'), 'https://www.norrtag.se', 'none',
    'Regionalzüge in Nordschweden.', 'Regional trains in northern Sweden.'),
  op('vr', 'VR', 'FI', w('VR'), 'https://www.vr.fi', 'unknown',
    'Die finnische Bahn.', 'The Finnish national railway.', { pass: 'ok' }),
  op('elron', 'Elron', 'EE', w('elron'), 'https://elron.ee', 'unknown',
    'Die Personenzüge in Estland.', "Estonia's passenger trains.", { pass: 'ok' }),
  op('ltg', 'LTG Link', 'LT LV PL', w('LTG(?: link)?'), 'https://ltglink.lt', 'unknown',
    'Die Personenzüge in Litauen.', "Lithuania's passenger trains.", { pass: 'ok' }),
  op('vivi', 'Vivi', 'LV', w('vivi|pasažieru vilciens'), 'https://www.vivi.lv', 'unknown',
    'Die Personenzüge in Lettland.', "Latvia's passenger trains.", { pass: 'ok' }),

  // Südosteuropa
  op('cfr', 'CFR Călători', 'RO HU', w('CFR'), 'https://www.cfrcalatori.ro', 'unknown',
    'Die rumänische Staatsbahn.', 'The Romanian national railway.', { pass: 'ok' }),
  op('astra', 'Astra Trans Carpatic', 'RO', w('astra trans|ATC'), 'https://www.astratranscarpatic.ro', 'unknown',
    'Private rumänische Bahn.', 'A private Romanian train company.'),
  op('transferoviar', 'Transferoviar Călători', 'RO', w('transferoviar|TFC'), 'https://www.transferoviarcalatori.ro', 'unknown',
    'Private rumänische Regionalbahn.', 'A private Romanian regional railway.'),
  op('regiocalatori', 'Regio Călători', 'RO', w('regio c[ăa]l[ăa]tori'), 'https://www.regiocalatori.ro', 'unknown',
    'Private rumänische Regionalbahn.', 'A private Romanian regional railway.'),
  op('softrans', 'Softrans', 'RO', w('softrans'), 'https://www.softrans.ro', 'unknown',
    'Private rumänische Bahn.', 'A private Romanian train company.'),
  op('interregional', 'Interregional Călători', 'RO', w('interregional(?: c[ăa]l[ăa]tori)'), 'https://www.interregional.ro', 'unknown',
    'Private rumänische Regionalbahn.', 'A private Romanian regional railway.'),
  op('bdz', 'BDŽ', 'BG', w('BD[ZŽ]|БДЖ'), 'https://www.bdz.bg', 'unknown',
    'Die bulgarische Staatsbahn.', 'The Bulgarian national railway.', { pass: 'ok' }),
  op('hellenic', 'Hellenic Train', 'GR', w('hellenic|HT'), 'https://www.hellenictrain.gr', 'unknown',
    'Die Personenzüge in Griechenland.', "Greece's passenger trains.", { pass: 'ok' }),
  op('sz', 'SŽ', 'SI', w('SŽ|slovenske železnice'), 'https://potniski.sz.si', 'unknown',
    'Die slowenische Bahn.', 'The Slovenian national railway.', { pass: 'ok' }),
  op('hzpp', 'HŽPP', 'HR', w('HŽ(?:PP)?|hrvatske željeznice'), 'https://www.hzpp.hr', 'unknown',
    'Die kroatische Personenbahn.', "Croatia's passenger railway.", { pass: 'ok' }),
  op('srbijavoz', 'Srbijavoz', 'RS', w('srbija ?voz'), 'https://www.srbvoz.rs', 'unknown',
    'Die serbische Personenbahn.', "Serbia's passenger railway.", { pass: 'ok' }),
  op('zpcg', 'ŽPCG', 'ME RS', w('ŽPCG|željeznički prevoz crne gore'), 'https://www.zpcg.me', 'unknown',
    'Die Bahn in Montenegro.', "Montenegro's passenger railway.", { pass: 'ok' }),
  op('bih', 'ŽFBH / ŽRS', 'BA', w('ŽFBH|ŽRS|željeznice (?:federacije|republike srpske)'), 'https://www.zfbh.ba', 'unknown',
    'Die zwei Bahnen in Bosnien und Herzegowina.', 'The two railways of Bosnia and Herzegovina.', { pass: 'ok' }),
  op('tcdd', 'TCDD Taşımacılık', 'TR BG', w('TCDD'), 'https://www.tcddtasimacilik.gov.tr', 'unknown',
    'Die türkische Staatsbahn.', 'The Turkish national railway.', { pass: 'ok' }),
  op('uz', 'Ukrzaliznytsia', 'UA PL', w('ukrzali[zs]nytsia|укрзалізниця|UZ'), 'https://www.uz.gov.ua', 'unknown',
    'Die ukrainische Staatsbahn.', 'The Ukrainian national railway.'),

  // Großbritannien und Irland
  op('lner', 'LNER', 'GB', w('LNER|london north eastern'), 'https://www.lner.co.uk', 'can',
    'Schnellzug von London nach Nordengland und Schottland.', 'Fast trains from London to northern England and Scotland.', { pass: 'ok' }),
  op('avanti', 'Avanti West Coast', 'GB', w('avanti'), 'https://www.avantiwestcoast.co.uk', 'can',
    'Fernzug von London nach Manchester, Liverpool und Glasgow.', 'Long-distance trains from London to Manchester, Liverpool and Glasgow.', { pass: 'ok' }),
  op('gwr', 'GWR', 'GB', w('GWR|great western'), 'https://www.gwr.com', 'can',
    'Züge von London nach Westengland und Wales.', 'Trains from London to western England and Wales.', { pass: 'ok' }),
  op('scotrail', 'ScotRail', 'GB', w('scotrail'), 'https://www.scotrail.co.uk', 'unknown',
    'Die Züge in Schottland.', "Scotland's train company.", { pass: 'ok' }),
  op('lumo', 'Lumo', 'GB', w('lumo'), 'https://www.lumo.co.uk', 'unknown',
    'Günstiger privater Zug London–Edinburgh.', 'A low-cost private train between London and Edinburgh.'),
  op('hulltrains', 'Hull Trains', 'GB', w('hull trains'), 'https://www.hulltrains.co.uk', 'unknown',
    'Privater Zug zwischen London und Hull.', 'A private train between London and Hull.', { pass: 'ok' }),
  op('grandcentral', 'Grand Central', 'GB', w('grand central'), 'https://www.grandcentralrail.com', 'unknown',
    'Privater Zug von London nach Nordengland.', 'A private train from London to northern England.', { pass: 'ok' }),
  op('crosscountry', 'CrossCountry', 'GB', w('cross ?country'), 'https://www.crosscountrytrains.co.uk', 'can',
    'Lange Strecken quer durch Großbritannien, ohne London.', 'Long routes across Britain that skip London.', { pass: 'ok' }),
  op('tfw', 'Transport for Wales', 'GB', w('TfW|transport for wales'), 'https://tfw.wales', 'unknown',
    'Die Züge in Wales.', 'Train company for Wales.', { pass: 'ok' }),
  op('nir', 'NI Railways (Translink)', 'GB IE', w('NIR|NI railways|translink'), 'https://www.translink.co.uk', 'unknown',
    'Die Züge in Nordirland.', 'Trains in Northern Ireland.', { pass: 'ok' }),
  op('irishrail', 'Irish Rail', 'IE GB', w('irish rail|iarnr[óo]d [ée]ireann|IÉ'), 'https://www.irishrail.ie', 'can',
    'Die irische Bahn.', "Ireland's national railway.", { pass: 'ok' }),
  op('gb', 'National Rail', 'GB', /^(?:national rail|northern(?! ireland)|southern|southeastern|south western|transpennine|east midlands|west midlands|london northwestern|london overground|greater anglia|thameslink|great northern|chiltern|c2c|merseyrail|heathrow express|gatwick express|elizabeth line)/i, 'https://www.nationalrail.co.uk', 'unknown',
    'Britische Bahn. Alle Verbindungen findest du bei National Rail.', 'A British train company. National Rail lists all routes.', { pass: 'ok' }),
]

/** Busse, Trams und Schiffe haben eigene Regeln */
const NOT_RAIL = /^(subway|tram|bus|coach|ferry|cable|air|walk)$/

export function operatorInfo(line: Pick<Line, 'name' | 'operator' | 'category' | 'mode'>): OperatorInfo | undefined {
  if (NOT_RAIL.test(line.mode)) return undefined
  const text = `${line.operator ?? ''} ${line.name}`.trim()
  return OPERATORS.find((o) => o.match.test(text) && (!o.cat || o.cat.test(line.category)))
}
