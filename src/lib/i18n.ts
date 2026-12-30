import { useSyncExternalStore } from 'react'
import { settings } from './store.ts'

const de = {
  search: 'Suche', station: 'Bahnhof', map: 'Karte', saved: 'Gemerkt', data: 'Datenlage', settings: 'Einstellungen',
  from: 'Von', to: 'Nach', via: 'Über', fromHint: 'Bahnhof, Ort oder Adresse', toHint: 'Wohin?', viaHint: 'Zwischenhalt (optional)', swap: 'Start und Ziel tauschen',
  now: 'Jetzt', depart: 'Abfahrt', arrive: 'Ankunft', departures: 'Abfahrt', arrivals: 'Ankunft', date: 'Datum', time: 'Uhrzeit',
  find: 'Verbindungen suchen', options: 'Optionen', optionsOn: '{n} aktiv', here: 'Mein Standort', locating: 'Standort wird gesucht', noLocation: 'Standort nicht verfügbar. Erlaube den Zugriff in den Browser-Einstellungen.',
  recent: 'Zuletzt gesucht', tryOut: 'Zum Ausprobieren', nothingFound: 'Nichts gefunden. Prüfe die Schreibweise oder gib weniger ein.', typeMore: 'Gib mindestens zwei Buchstaben ein.',
  modes: 'Verkehrsmittel', fast: 'Hochgeschwindigkeit', long: 'Fern- und Nachtzüge', regional: 'Regionalzüge', suburban: 'S-Bahn', local: 'U-Bahn, Tram, Bus', coach: 'Fernbus', ferry: 'Fähre',
  maxChanges: 'Höchstens umsteigen', any: 'Egal', direct: 'Direkt', buffer: 'Zusätzliche Umsteigezeit', none: 'Keine', minutesShort: '{n} min',
  wheelchair: 'Rollstuhlgerechte Wege', bike: 'Fahrrad mitnehmen', noReservation: 'Ohne Reservierungspflicht', reset: 'Zurücksetzen', apply: 'Übernehmen', close: 'Schließen', clear: 'Leeren', back: 'Zurück', edit: 'Ändern',
  earlier: 'Früher', later: 'Später', changes0: 'direkt', changes1: '1 Umstieg', changesN: '{n} Umstiege', noJourneys: 'Keine Verbindung gefunden', noJourneysHint: 'Wähle eine andere Zeit oder erlaube mehr Verkehrsmittel und Umstiege.',
  cancelled: 'fällt aus', partCancelled: 'Teilausfall', onTime: 'pünktlich', lateBy: '{n} min später', earlyBy: '{n} min früher', planOnly: 'nur Sollfahrplan', track: 'Gleis', trackShort: 'Gl.', trackChange: 'Gleiswechsel: {b} statt {a}',
  changeAt: 'Umsteigen in {s}', changeTime: '{n} min zum Umsteigen', tight: 'Knapp', missed: 'Anschluss weg', safe: 'Anschluss hält', staySeated: 'Sitzen bleiben, der Zug fährt weiter', walk: 'Fußweg', walkTo: '{n} min zu Fuß nach {s}', meters: '{n} m',
  altTitle: 'Neue Verbindung ab {s}', altFind: 'Ersatz ab {s} suchen', share: 'Teilen', shared: 'Link kopiert', save: 'Merken', savedDone: 'Gemerkt', unsave: 'Nicht mehr merken', stopsN: '{n} Halte', stops1: '1 Halt', nonstop: 'ohne Halt', showStops: 'Halte zeigen', hideStops: 'Halte ausblenden',
  direction: 'Richtung {s}', fromPlace: 'aus {s}', operator: 'Betreiber', reservationNeeded: 'Reservierungspflicht', bikesOk: 'Fahrradmitnahme möglich', compensation: 'Ab 60 Minuten Verspätung am Ziel steht dir in der EU meist ein Teil des Fahrpreises zu: 25 Prozent, ab 120 Minuten 50 Prozent.',
  why: 'Warum?', whyLate: 'Warum ist der Zug verspätet?', whyCancelled: 'Warum fällt der Zug aus?', whyLater: 'Warum später +{n} min?', noReason: 'Für diesen Zug nennt keine Quelle einen Grund.', reportedBy: 'Gemeldet von {s}', reportedAt: 'um {t}',
  arose: 'Wo die Zeit verloren ging', stepBetween: 'zwischen {a} und {b}', stepAt: 'beim Halt in {a}', stepStart: 'schon bei der Abfahrt in {a}', caughtUp: 'aufgeholt', lost: 'verloren',
  circulation: 'Woher der Zug kommt und wohin er weiterfährt', comesFrom: 'Kommt als {l} aus {s}', goesTo: 'Fährt weiter als {l} nach {s}', arrivesAt: 'an {t}', leavesAt: 'ab {t}', turnPlan: 'Pause am Bahnhof: {n} min', turnNow: 'jetzt {n} min', turnNone: 'Kein Zug gefunden, der hier passend endet oder beginnt.',
  confirmed: 'Bestätigt über die Fahrzeugnummer', likely: 'Wahrscheinlich', possible: 'Möglich', because: 'Wie wir darauf kommen: {s}', evTrack: 'gleiches Gleis', evLine: 'gleiche Linie', evOperator: 'gleicher Betreiber', evRoute: 'fährt dieselbe Strecke zurück', evVehicle: 'gleiches Fahrzeug', evOnly: 'einziger passender Zug',
  knockOn: 'Der Zubringer kommt so spät, dass die Abfahrt wohl erst um {t} klappt (+{n}). Das ist unsere Einschätzung, keine Meldung der Bahn.',
  route: 'Zuglauf', sources: 'Quellen', sourcesHint: 'Was welche Quelle gerade sagt', srcDelay: '{n} min', srcNoMatch: 'kennt diesen Zug nicht', srcError: 'antwortet gerade nicht', srcOff: 'nicht eingerichtet', srcPlan: 'nur Fahrplan', checked: 'geprüft {t}',
  basisObserved: 'gemessen', basisPredicted: 'Prognose', basisPropagated: 'hochgerechnet', basisPlan: 'Sollfahrplan', notices: 'Meldungen', more: 'Mehr dazu', formation: 'Wagenreihung', vehicles: 'Fahrzeuge', class1: '1. Klasse', class2: '2. Klasse', sector: 'Sektor', closed: 'geschlossen',
  load1: 'wenig Andrang', load2: 'mittlerer Andrang', load3: 'hoher Andrang', nextStop: 'Nächster Halt', arrived: 'Fahrt beendet', notStarted: 'Noch nicht abgefahren', atStation: 'Steht in {s}', underway: 'Unterwegs nach {s}',
  boardEmpty: 'Keine Züge in diesem Zeitraum', boardHint: 'Bahnhof suchen', nearby: 'In deiner Nähe', filter: 'Züge', filterFast: 'Fern', filterRegio: 'Regional', filterAll: 'Alle', updated: 'Stand {t}',
  savedEmpty: 'Noch nichts gemerkt', savedEmptyHint: 'Tippe bei einer Verbindung, einem Zug oder einem Bahnhof auf „Merken“. Gemerkte Reisen kannst du auch ohne Netz öffnen.', journeys: 'Reisen', trains: 'Züge', stations: 'Bahnhöfe', routes: 'Strecken', remove: 'Entfernen', past: 'Vergangen',
  offline: 'Keine Internetverbindung. Du siehst den letzten Stand.', stale: 'Letzter Stand von {t}', errUpstream: 'Die Fahrplanquelle antwortet gerade nicht.', errTimeout: 'Die Fahrplanquelle braucht zu lange.', errBusy: 'Gerade sind zu viele Anfragen unterwegs.', errNotFound: 'Diese Fahrt gibt es im aktuellen Fahrplan nicht mehr.', errPage: 'Diese Seite gibt es nicht.', errOffline: 'Du bist offline.', retry: 'Nochmal versuchen', openDemo: 'Demo ansehen',
  demoBanner: 'Demodaten: Züge und Zeiten sind erfunden.', demoOff: 'Live-Daten', demoOn: 'Demodaten zeigen', demoText: 'Zum Ausprobieren ohne Netz. Züge, Nummern und Verspätungen sind erfunden.',
  language: 'Sprache', theme: 'Aussehen', themeAuto: 'Automatisch', themeLight: 'Hell', themeDark: 'Dunkel', dataTitle: 'Woher die Daten kommen', dataIntro: 'RailMatrix fragt offene Bahn-Schnittstellen in ganz Europa ab und legt sie zusammen. Widersprechen sie sich, gilt die Quelle im jeweiligen Land.',
  stateOk: 'antwortet', stateError: 'gestört', stateOff: 'nicht eingerichtet', stateTest: 'wird geprüft', gRoutes: 'Verbindungen', gTimetable: 'Fahrplan', gRealtime: 'Echtzeit', gNotices: 'Meldungen', gReasons: 'Gründe', gTracks: 'Gleise', gLoad: 'Auslastung', gFormation: 'Wagenreihung', gVehicles: 'Fahrzeugnummern',
  limits: 'Was die App nicht weiß', limit1: 'Echtzeit gibt es nur, wo eine Bahn sie offen anbietet. Fehlt sie, steht „nur Sollfahrplan“ dabei.', limit2: 'Für viele Züge innerhalb Österreichs gibt es keine offene Echtzeitquelle. Grenzüberschreitende Züge haben sie meist trotzdem, weil Nachbarländer sie melden. Ein kostenloser Zugang der Verkehrsauskunft Österreich schließt die Lücke.', limit3: 'Aus welchem Zug ein Zug wendet, veröffentlicht fast niemand. Wir leiten es aus Gleis, Linie und Zeit ab und sagen, wie sicher das ist.',
  install: 'Auf den Home-Bildschirm', installText: 'In Safari auf Teilen tippen, dann „Zum Home-Bildschirm“. RailMatrix startet danach wie eine App.', about: 'Über RailMatrix', aboutText: 'Freie Software, nicht kommerziell, ohne Werbung und ohne Konto. Deine Favoriten bleiben auf diesem Gerät.', code: 'Quellcode', attribution: 'Datenquellen und Lizenzen',
  mapTrains: '{n} Züge', mapHint: 'Tippe auf einen Zug', mapZoom: 'Näher heranzoomen zeigt auch Regionalzüge', zoomIn: 'Näher', zoomOut: 'Weiter weg', mapLoading: 'Züge werden geladen', openTrain: 'Zug öffnen', legendLive: 'mit Echtzeit', legendPlan: 'nach Fahrplan', legendLate: 'verspätet',
  stranded: 'Gestrandet?', strandedText: 'Ab deinem Standort weiter, mit allem, was fährt', rescueNote: 'Alles, was fährt: auch Fernbus und bis zu einer Stunde Fußweg. Die früheste Ankunft steht oben.', moreWays: 'Nichts dabei?', moreWaysText: 'Mit Fernbus und längerem Fußweg suchen', onward: 'Weiterkommen ab {s}',
  passOn: 'Ich reise mit Interrail oder Eurail', passText: 'Zeigt, wo du reservieren musst und was der Pass meist nicht abdeckt.', seats1: '1 Reservierung nötig', seatsN: '{n} Reservierungen nötig', notInPass: 'meist nicht im Interrail-Pass', passList: 'Offizielle Liste der Bahnen im Pass',
  coverTitle: 'Echtzeit in Europa', coverText: 'Gemessen an den Zügen der nächsten drei Stunden an einem großen Bahnhof je Land.', coverNone: 'gerade kein Zug', coverNoLive: 'nur Fahrplan', coverTrains: '{a} von {b} Zügen',
  nowMark: 'jetzt', first: 'zuerst da', fastest: 'am schnellsten', fewest: 'wenigste Umstiege', delayHead: 'Verspätung', endsHere: 'Endet heute hier', startsHere: 'Beginnt heute hier', partNote: 'Der Zug lässt heute Halte aus: {s}', byPlan: 'laut Plan', plannedAt: 'geplant ab {t}',
  expected: 'Voraussichtlich noch', turnGone: 'Dieser Zug fällt aus. Welcher Zug stattdessen kommt, meldet niemand.', replaceFrom: 'Ersatz ab {s} suchen', colTime: 'Zeit', colTo: 'Nach', colFrom: 'Von',
  day0: 'Heute', day1: 'Morgen', dayM: 'Gestern', hours: '{h} h {m}', loading: 'Lädt', results: 'Verbindungen', perList: 'Liste', selected: 'Ausgewählt', tomorrow: '+{n} Tag', viaList: 'über {s}', extraStop: 'Zusatzhalt', noBoarding: 'nur Ausstieg', noAlighting: 'nur Einstieg', skip: 'Halt entfällt', delayShort: '+{n}', trainPage: 'Zuglauf öffnen', yourStop: 'Dein Halt',
}
type Key = keyof typeof de
const en: Record<Key, string> = {
  search: 'Search', station: 'Station', map: 'Map', saved: 'Saved', data: 'Data', settings: 'Settings',
  from: 'From', to: 'To', via: 'Via', fromHint: 'Station, place or address', toHint: 'Where to?', viaHint: 'Stopover (optional)', swap: 'Swap start and destination',
  now: 'Now', depart: 'Depart', arrive: 'Arrive', departures: 'Departures', arrivals: 'Arrivals', date: 'Date', time: 'Time',
  find: 'Find connections', options: 'Options', optionsOn: '{n} on', here: 'My location', locating: 'Finding your location', noLocation: 'Location unavailable. Allow access in your browser settings.',
  recent: 'Recent searches', tryOut: 'Try one of these', nothingFound: 'Nothing found. Check the spelling or type less.', typeMore: 'Type at least two letters.',
  modes: 'Transport', fast: 'High-speed', long: 'Long-distance and night trains', regional: 'Regional trains', suburban: 'Suburban rail', local: 'Metro, tram, bus', coach: 'Coach', ferry: 'Ferry',
  maxChanges: 'Maximum changes', any: 'Any', direct: 'Direct', buffer: 'Extra time to change', none: 'None', minutesShort: '{n} min',
  wheelchair: 'Step-free routes', bike: 'Bring a bicycle', noReservation: 'No compulsory reservation', reset: 'Reset', apply: 'Apply', close: 'Close', clear: 'Clear', back: 'Back', edit: 'Edit',
  earlier: 'Earlier', later: 'Later', changes0: 'direct', changes1: '1 change', changesN: '{n} changes', noJourneys: 'No connection found', noJourneysHint: 'Pick another time, or allow more transport and changes.',
  cancelled: 'cancelled', partCancelled: 'partly cancelled', onTime: 'on time', lateBy: '{n} min late', earlyBy: '{n} min early', planOnly: 'timetable only', track: 'Platform', trackShort: 'Pl.', trackChange: 'Platform change: {b} instead of {a}',
  changeAt: 'Change at {s}', changeTime: '{n} min to change', tight: 'Tight', missed: 'Connection lost', safe: 'Connection holds', staySeated: 'Stay on board, the train continues', walk: 'Walk', walkTo: '{n} min walk to {s}', meters: '{n} m',
  altTitle: 'New connection from {s}', altFind: 'Find a new route from {s}', share: 'Share', shared: 'Link copied', save: 'Save', savedDone: 'Saved', unsave: 'Remove from saved', stopsN: '{n} stops', stops1: '1 stop', nonstop: 'non-stop', showStops: 'Show stops', hideStops: 'Hide stops',
  direction: 'Towards {s}', fromPlace: 'from {s}', operator: 'Operator', reservationNeeded: 'Reservation required', bikesOk: 'Bicycles allowed', compensation: 'In the EU, arriving 60 minutes late usually entitles you to 25 percent of the fare, 120 minutes to 50 percent.',
  why: 'Why?', whyLate: 'Why is this train late?', whyCancelled: 'Why is this train cancelled?', whyLater: 'Why +{n} min later on?', noReason: 'No source gives a reason for this train.', reportedBy: 'Reported by {s}', reportedAt: 'at {t}',
  arose: 'Where the time was lost', stepBetween: 'between {a} and {b}', stepAt: 'while stopped at {a}', stepStart: 'already on departure from {a}', caughtUp: 'made up', lost: 'lost',
  circulation: 'Where the train comes from and goes next', comesFrom: 'Arrives as {l} from {s}', goesTo: 'Continues as {l} to {s}', arrivesAt: 'arr {t}', leavesAt: 'dep {t}', turnPlan: 'Time at the station: {n} min', turnNow: 'now {n} min', turnNone: 'No matching train starts or ends here.',
  confirmed: 'Confirmed by vehicle number', likely: 'Likely', possible: 'Possible', because: 'How we know: {s}', evTrack: 'same platform', evLine: 'same line', evOperator: 'same operator', evRoute: 'runs the same route back', evVehicle: 'same vehicle', evOnly: 'only matching train',
  knockOn: 'The incoming train is so late that departure probably won’t happen before {t} (+{n}). This is our estimate, not an announcement.',
  route: 'Route', sources: 'Sources', sourcesHint: 'What each source says right now', srcDelay: '{n} min', srcNoMatch: 'does not know this train', srcError: 'not responding', srcOff: 'not set up', srcPlan: 'timetable only', checked: 'checked {t}',
  basisObserved: 'measured', basisPredicted: 'forecast', basisPropagated: 'projected', basisPlan: 'timetable', notices: 'Notices', more: 'More', formation: 'Coach order', vehicles: 'Vehicles', class1: '1st class', class2: '2nd class', sector: 'Sector', closed: 'closed',
  load1: 'quiet', load2: 'moderately busy', load3: 'very busy', nextStop: 'Next stop', arrived: 'Journey finished', notStarted: 'Not departed yet', atStation: 'Standing at {s}', underway: 'On the way to {s}',
  boardEmpty: 'No trains in this period', boardHint: 'Find a station', nearby: 'Near you', filter: 'Trains', filterFast: 'Fast', filterRegio: 'Regional', filterAll: 'All', updated: 'As of {t}',
  savedEmpty: 'Nothing saved yet', savedEmptyHint: 'Tap “Save” on a connection, train or station. Saved trips open without a network too.', journeys: 'Trips', trains: 'Trains', stations: 'Stations', routes: 'Routes', remove: 'Remove', past: 'Past',
  offline: 'No internet connection. You are seeing the last known state.', stale: 'Last known at {t}', errUpstream: 'The timetable source is not responding.', errTimeout: 'The timetable source is taking too long.', errBusy: 'Too many requests right now.', errNotFound: 'This service is no longer in the timetable.', errPage: 'This page does not exist.', errOffline: 'You are offline.', retry: 'Try again', openDemo: 'Open the demo',
  demoBanner: 'Demo data: trains and times are invented.', demoOff: 'Live data', demoOn: 'Show demo data', demoText: 'For trying things out without a network. Trains, numbers and delays are invented.',
  language: 'Language', theme: 'Appearance', themeAuto: 'Automatic', themeLight: 'Light', themeDark: 'Dark', dataTitle: 'Where the data comes from', dataIntro: 'RailMatrix queries open rail interfaces across Europe and combines them. When they disagree, the source in the country concerned wins.',
  stateOk: 'responding', stateError: 'down', stateOff: 'not set up', stateTest: 'checking', gRoutes: 'Routing', gTimetable: 'Timetable', gRealtime: 'Real time', gNotices: 'Notices', gReasons: 'Reasons', gTracks: 'Platforms', gLoad: 'Occupancy', gFormation: 'Coach order', gVehicles: 'Vehicle numbers',
  limits: 'What the app does not know', limit1: 'Real time exists only where a railway publishes it openly. Otherwise you will see “timetable only”.', limit2: 'Many trains within Austria have no open real-time source. Cross-border trains usually do, because neighbouring countries report them. A free account from Verkehrsauskunft Österreich closes the gap.', limit3: 'Hardly anyone publishes which train turns around into which. We infer it from platform, line and time, and say how certain that is.',
  install: 'Add to Home Screen', installText: 'In Safari tap Share, then “Add to Home Screen”. RailMatrix then opens like an app.', about: 'About RailMatrix', aboutText: 'Free software, non-commercial, no ads, no account. Your favourites stay on this device.', code: 'Source code', attribution: 'Data sources and licences',
  mapTrains: '{n} trains', mapHint: 'Tap a train', mapZoom: 'Zoom in to see regional trains too', zoomIn: 'Zoom in', zoomOut: 'Zoom out', mapLoading: 'Loading trains', openTrain: 'Open train', legendLive: 'real time', legendPlan: 'by timetable', legendLate: 'late',
  stranded: 'Stranded?', strandedText: 'Carry on from where you are, with anything that runs', rescueNote: 'Anything that runs, including coaches and up to an hour on foot. Earliest arrival first.', moreWays: 'Nothing suitable?', moreWaysText: 'Search with coaches and longer walks', onward: 'Carry on from {s}',
  passOn: 'I travel with Interrail or Eurail', passText: 'Shows where you need a reservation and what the pass usually does not cover.', seats1: '1 reservation needed', seatsN: '{n} reservations needed', notInPass: 'usually not covered by Interrail', passList: 'Official list of railways in the pass',
  coverTitle: 'Real time across Europe', coverText: 'Measured on trains in the next three hours at one large station per country.', coverNone: 'no trains right now', coverNoLive: 'timetable only', coverTrains: '{a} of {b} trains',
  nowMark: 'now', first: 'arrives first', fastest: 'fastest', fewest: 'fewest changes', delayHead: 'Delay', endsHere: 'Ends here today', startsHere: 'Starts here today', partNote: 'Skipping stops today: {s}', byPlan: 'as planned', plannedAt: 'planned dep {t}',
  expected: 'Still expected', turnGone: 'That train is cancelled. Nobody reports which train comes instead.', replaceFrom: 'Find a replacement from {s}', colTime: 'Time', colTo: 'To', colFrom: 'From',
  day0: 'Today', day1: 'Tomorrow', dayM: 'Yesterday', hours: '{h} h {m}', loading: 'Loading', results: 'Connections', perList: 'List', selected: 'Selected', tomorrow: '+{n} day', viaList: 'via {s}', extraStop: 'Extra stop', noBoarding: 'alighting only', noAlighting: 'boarding only', skip: 'Stop cancelled', delayShort: '+{n}', trainPage: 'Open full route', yourStop: 'Your stop',
}

export type T = (key: Key, vars?: Record<string, string | number>) => string
export type { Key }
export function useT(): T {
  const s = useSyncExternalStore(settings.subscribe, settings.get)
  return translate(s.lang)
}
const tables = { de, en }
const made = new Map<string, T>()
export function translate(lang: 'de' | 'en'): T {
  let t = made.get(lang)
  if (!t) {
    t = (key, vars) => (vars ? tables[lang][key].replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? '')) : tables[lang][key])
    made.set(lang, t)
  }
  return t
}
