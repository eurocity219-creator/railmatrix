# RailMatrix

Zugauskunft für ganz Europa: Verbindungen auf einer gemeinsamen Zeitachse, Echtzeit und die Antwort auf die Frage, **warum** ein Zug zu spät ist.

**Live:** https://railmatrix.vercel.app

## Was die App kann

- Verbindungen suchen, auch mit Zwischenhalt, Rollstuhl, Fahrrad oder ohne Reservierungspflicht
- Matrix-Ansicht: alle Verbindungen auf derselben Zeitachse
- Anschlussprüfung mit Ersatzsuche
- Zuglauf mit Soll- und Ist-Zeiten, Verspätungslinie und Verspätungsgrund
- Wende: aus welchem Zug ein Zug entsteht, mit Angabe, wie sicher das ist
- Abfahrts- und Ankunftstafeln, Bahnkarte mit fahrenden Zügen
- **Gestrandet?** Weiterkommen mit allem, was fährt, auch Fernbus und langer Fußweg
- Hinweise für Interrail und Eurail: Reservierungspflicht, nicht enthaltene Bahnen
- Gemessene Echtzeit-Abdeckung für 30 Länder
- Merken von Reisen, Zügen und Bahnhöfen, auch offline lesbar
- Deutsch und Englisch, helles und dunkles Aussehen, auf dem iPhone installierbar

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
| [VAO Start](https://verkehrsauskunft.at/start) | Österreich | `VAO_ACCESS_ID`, `VAO_BASE_URL` |

Schlüssel gehören in die Umgebungsvariablen des Servers (Vercel → Project → Settings → Environment Variables), nie in den Code. Die Quellen mit Schlüssel schalten sich von selbst ein. Der Anschluss an VAO Start folgt der HAFAS-ReST-Beschreibung und ist noch nicht mit einem echten Zugang getestet.

Transitous ist für freie, nicht kommerzielle Projekte gedacht und wird ehrenamtlich betrieben. RailMatrix speichert Antworten kurz zwischen und begrenzt seine Abrufe je Quelle selbst (`server/http.ts`).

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
| `server/demo/` | Demonetz mit eigenem Routenplaner |
| `src/` | Oberfläche (React) |
| `split/` | Teilstrecke, eigenes Werkzeug zum Teilen von Tickets (`npm run build:split`) |
| `scripts/build-vercel.mjs` | Ausgabe für Vercel |

## Lizenz und Dank

Code: MIT. Karten: Natural Earth (gemeinfrei). Schrift: Sofia Sans (OFL). Die Klartexte der DB-Meldungscodes und die Bahnhofsliste stammen aus [Travel::Status::DE::IRIS](https://github.com/derf/Travel-Status-DE-IRIS). Fahrplandaten: siehe [Quellen von Transitous](https://transitous.org/sources/), Adressen © OpenStreetMap-Mitwirkende.

RailMatrix gehört zu keiner Bahn. Alle Angaben ohne Gewähr.
