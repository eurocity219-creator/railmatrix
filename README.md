# RailMatrix

Zugauskunft für ganz Europa: Verbindungen auf einer gemeinsamen Zeitachse, Echtzeit und die Antwort auf die Frage, **warum** ein Zug zu spät ist.

**Live:** https://railmatrix.vercel.app

## Was die App kann

- **Live-Ansicht** wie eine Bordkarte: Planzeit und echte Zeit, Gleis und Sektor, Fortschritt, Kilometer, Restzeit und ein Satz, was jetzt zu tun ist
- **Falscher Zug?** Warnung bei Umwegen (Wien–Salzburg über Graz und Villach), geteilten Zügen und Zügen, die man leicht verwechselt
- **Benachrichtigungen** bei neuem Gleis, neuer Abfahrt, Ausfall, zum Einsteigen und Aussteigen
- **Wohin willst du heute?** Tagesausflüge, Reisen über Nacht und Zwischenstopps, die der Fahrplan wirklich hergibt
- Reservierung, Gepäck, Interrail und Betreiber je Zug, dazu Zugname und Höhepunkte der Strecke mit Foto
- Auslastung laut Bahn, wo es sie gibt, und Meldungen von Reisenden je Wagen
- Verbindungen suchen, auch mit Zwischenhalt, Rollstuhl, Fahrrad oder ohne Reservierungspflicht
- Verbindungen als klare Karten: Abfahrt, Ankunft, Zug und Gleis auf einen Blick, Fernverkehr rot, Nahverkehr blau
- Anschlussprüfung mit Ersatzsuche
- Zuglauf mit Soll- und Ist-Zeiten, Verspätungslinie und Verspätungsgrund
- Wende: aus welchem Zug ein Zug entsteht, mit Angabe, wie sicher das ist
- Abfahrts- und Ankunftstafeln mit der Linie, die am Bahnsteig steht (R 3, REX 3, S11), statt der Zugnummer
- Ab einer Minute zu spät ist die Zeit rot, sonst grün
- Große Karte: klare Gleise, Tunnel gestrichelt, fahrende Züge, Satellit, 3D-Relief und Wahrzeichen wie Semmering oder Lötschberg-Basistunnel
- **Wie weit komme ich?** Alle Bahnhöfe, die in 1 bis 8 Stunden erreichbar sind
- **Der Zug:** Fotos außen und innen, Wagen mit Klasse und Angebot, Sitzschema, wo die Plätze bekannt sind, dazu der Weg zur Reihung auf vagonWEB
- **Nur Belegtes:** Sätze, Zahlen und Lagen zu Orten und Wahrzeichen sind gegen die Wikipedia geprüft (`/api/proof`, `scripts/checked.ts`). Ohne Beleg spricht der Artikel selbst
- **Links oder rechts?** Auf welcher Seite Burg, See oder Berg liegt, aus Strecke und Koordinate berechnet
- **Ruhezone und Familienbereich:** Klasse und Wagen, Regeln mit Quelle und was hilft, wenn es laut ist
- **Reisetagebuch:** gefahrene Kilometer, Fahrzeit, Länder mit Flagge, Verspätung, durchfahrene Wahrzeichen, Ausgabe als Tabelle
- **Konto** ohne E-Mail und Passwort. Das Gerät verschlüsselt, der Server kann nichts lesen
- **Gegenprüfung:** zeigt bei jedem Zug, ob sich die Quellen einig sind
- **Gestrandet?** Weiterkommen mit allem, was fährt, auch Fernbus und langer Fußweg
- Hinweise für Interrail und Eurail: Reservierungspflicht, nicht enthaltene Bahnen
- Gemessene Echtzeit-Abdeckung für 30 Länder
- Merken von Reisen, Zügen und Bahnhöfen, auch offline lesbar
- 26 Sprachen (24 maschinell übersetzt), helles und dunkles Aussehen, auf dem iPhone installierbar, kurzes Tippgefühl bei Tasten und Reglern

## Datenquellen

| Quelle | Gebiet | Schlüssel nötig |
|---|---|---|
| [Transitous](https://transitous.org/sources/) | Europa: Routing, Fahrplan, Echtzeit | nein |
| [dbf.finalrewind.org](https://dbf.finalrewind.org/) (DB IRIS) | Deutschland: Gründe, Gleise | nein |
| [DB Timetables](https://developers.deutschebahn.com/) | Deutschland, ersetzt DBF | `DB_CLIENT_ID`, `DB_API_KEY` |
| [transport.opendata.ch](https://transport.opendata.ch/) | Schweiz | nein |
| [Digitraffic](https://www.digitraffic.fi/en/railway-traffic/) (Fintraffic, CC BY 4.0) | Finnland | nein |
| [Entur](https://developer.entur.org/) (NLOD) | Norwegen | nein |
| [iRail](https://docs.irail.be/) | Belgien | nein |
| [Irish Rail](https://api.irishrail.ie/realtime/) | Irland | nein |
| [VAO Start](https://verkehrsauskunft.at/start) | Österreich | `VAO_ACCESS_ID`, `VAO_BASE_URL` (Vertrag) |
| [National Rail Darwin](https://raildata.org.uk/) | Großbritannien: Zeiten, Gleise, Gründe | `RDM_KEY` (kostenlos) |
| [Trafikverket](https://data.trafikverket.se/) (CC0) | Schweden: Zeiten, Gleise, Gründe | `TRAFIKVERKET_KEY` (kostenlos) |

Schlüssel gehören in die Umgebungsvariablen des Servers (Vercel → Project → Settings → Environment Variables), nie in den Code. Die Quellen mit Schlüssel schalten sich von selbst ein. Die Anschlüsse an VAO Start, National Rail und Trafikverket folgen den Beschreibungen der Anbieter und sind noch nicht mit einem echten Zugang getestet.

Transitous ist für freie, nicht kommerzielle Projekte gedacht und wird ehrenamtlich betrieben. RailMatrix speichert Antworten kurz zwischen und begrenzt seine Abrufe je Quelle selbst (`server/http.ts`).

### Karten, Bilder, Bahnhöfe

| Quelle | Wofür | Lizenz |
|---|---|---|
| [OpenFreeMap](https://openfreemap.org/), [OpenStreetMap](https://www.openstreetmap.org/copyright) | Karte und Gleise | ODbL |
| [Sentinel-2 cloudless von EOX](https://s2maps.eu/) | Satellitenbild Europa | CC BY-NC-SA 4.0, nicht kommerziell |
| [basemap.at](https://basemap.at/) | Luftbild Österreich | CC BY 4.0 |
| [swisstopo SWISSIMAGE](https://www.swisstopo.admin.ch/) | Luftbild Schweiz | freie Nutzung mit Quellenangabe |
| [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) | Höhen | offen, siehe Seite |
| [Wikimedia Commons](https://commons.wikimedia.org/) und Wikipedia | Fotos, Kurztexte | steht bei jedem Bild |
| [trainline-eu/stations](https://github.com/trainline-eu/stations) | Lage der Bahnhöfe | ODbL |

vagonWEB behält sich das automatische Auslesen vor. RailMatrix verlinkt deshalb nur auf die passende Seite.

### Konto

Der Schlüssel entsteht auf dem Gerät und verlässt es nie. Aus ihm werden eine Kennung, ein Zugangsnachweis und der Schlüssel für AES-GCM abgeleitet. Auf dem Server (Vercel Blob, Frankfurt, nicht öffentlich) liegt nur der Geheimtext. Dafür braucht das Projekt die Variable `BLOB_READ_WRITE_TOKEN`, die Vercel beim Verbinden des Speichers selbst setzt. Lokal genügt der Arbeitsspeicher. `/api/health` prüft den Speicher.

## Benachrichtigungen, KI, echte App

- **Benachrichtigungen:** Web Push. Das Schlüsselpaar entsteht beim ersten Mal auf dem Server und liegt im privaten Speicher. Eine Warteschlange weckt `server/watch.ts`, je näher die Abfahrt, desto öfter.
- **KI:** optional über das Vercel AI Gateway (`AI_MODEL`, Standard `mistral/mistral-5-flash`, Rechenzentrum in der EU). Ohne Freischaltung wählt eine Punktezahl.
- **Echte App:** Quelltext für iPhone und Android in `native/`, noch nicht übersetzt. Siehe `native/README.md`.
- **Rauchtest:** `node scripts/smoke.mjs` prüft die laufende App.

## Entwickeln

```sh
npm install
npm run dev      # http://127.0.0.1:5173, /api läuft mit
npm test
npm run build
```

Ohne Netz: in den Einstellungen „Demodaten zeigen“ einschalten.

| Ordner | Inhalt |
|---|---|
| `shared/types.ts` | das einheitliche Format |
| `server/motis.ts` | europäische Basis (Transitous) |
| `server/enrich/` | nationale Quellen und Zusammenführung |
| `server/turnaround.ts` | Wende-Erkennung |
| `server/lines.ts` | Linie statt Zugnummer |
| `server/account.ts`, `src/lib/account.ts` | Konto und Verschlüsselung |
| `src/map/` | große Karte (MapLibre) |
| `shared/landmarks.ts`, `shared/rolling.ts` | Wahrzeichen, Zugtypen und Fotos |
| `server/demo/` | Demonetz mit eigenem Routenplaner |
| `src/` | Oberfläche (React) |
| `split/` | Teilstrecke, eigenes Werkzeug zum Teilen von Tickets (`npm run build:split`) |
| `scripts/build-vercel.mjs` | Ausgabe für Vercel |

## Lizenz und Dank

Code: MIT. Kleine Karten: Natural Earth (gemeinfrei), Hauptachsen und lange Tunnel aus Laufwegen von Transitous auf Basis von © OpenStreetMap (ODbL), gebaut mit `scripts/build-axes.py`, große Karte und Bilder: siehe oben. Schrift: Sofia Sans (OFL). Die Klartexte der DB-Meldungscodes und die Bahnhofsliste stammen aus [Travel::Status::DE::IRIS](https://github.com/derf/Travel-Status-DE-IRIS). Fahrplandaten: siehe [Quellen von Transitous](https://transitous.org/sources/), Adressen © OpenStreetMap-Mitwirkende.

RailMatrix gehört zu keiner Bahn. Alle Angaben ohne Gewähr.
