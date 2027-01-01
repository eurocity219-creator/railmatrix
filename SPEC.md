# RailMatrix: Spezifikation

**Aufgabe:** Eine Zugauskunft für ganz Europa, die drei Fragen beantwortet: Wie komme ich hin? Ist mein Zug pünktlich? Und wenn nicht: warum?

## Wer sie benutzt
Reisende am Bahnsteig (iPhone, eine Hand, wenig Zeit) und Leute, die es genau wissen wollen (Zuglauf, Wende, Datenquelle).

## Kernfunktionen
1. **Verbindungssuche** von Tür zu Tür oder Bahnhof zu Bahnhof, mit Via, Verkehrsmitteln, Umstiegen, Umsteigezeit, Rollstuhl, Rad, ohne Reservierungspflicht.
2. **Verbindungskarten:** Eine Karte je Verbindung, aufgebaut wie eine Flugkarte: links groß die Abfahrt, rechts die Ankunft, dazwischen Dauer und Umstiege, darunter Zug und Gleis. Fernverkehr ist rot, Nahverkehr blau. (Die frühere Matrix mit Zeitachse war nicht verständlich und ist seit 1. Jänner 2027 weg.)
3. **Verbindungsdetail** mit Anschlussprüfung (hält, knapp, verpasst), Alternativen und Merken.
4. **Zugdetail:** Zuglauf mit Soll und Ist, Verspätungslinie, "Warum?", Herkunft und Wende, nächste Fahrt, Fotos, Wagenreihung (CH, BE, FI echt, sonst üblich), Wahrzeichen an der Strecke, Meldungen, Gegenprüfung der Quellen.
5. **Abfahrt und Ankunft** jedes Bahnhofs. Abfahrt blau, Ankunft weiß.
6. **Bahnkarte** im Vollbild: Gleise, Tunnel, Bahnhöfe, fahrende Züge mit Linie, Satellit, Relief, Wahrzeichen. Ohne WebGL2 erscheint die leichte Karte.
7. **Gemerkt:** Bahnhöfe, Strecken, Reisen mit Live-Stand, auch offline lesbar.
8. **Gestrandet:** Weiterkommen mit allem, was fährt, auch Fernbus und langer Fußweg, früheste Ankunft zuerst.
9. **Interrail und Eurail:** zeigt Reservierungspflicht und was der Pass meist nicht abdeckt.
10. **Datenlage:** welche Quelle antwortet gerade, was kann sie, was fehlt.
11. **Wie weit komme ich?** Reichweite ab einem Bahnhof, 1 bis 8 Stunden, mit Schieberegler.
12. **Reisetagebuch:** gefahrene Züge mit Kilometern nach Gleisverlauf, Fahrzeit, Ländern, Verspätung. Die echte Ankunft wird nach der Fahrt nachgetragen.
13. **Konto:** freiwillig, ein Schlüssel statt Passwort, Ende-zu-Ende-verschlüsselt.

## Datenquellen
| Quelle | Gebiet | Schlüssel | Liefert |
|---|---|---|---|
| Transitous (MOTIS 2) | Europa | nein | Routing, Fahrplan, Echtzeit wo offen verfügbar, Meldungen |
| DBF (IRIS) | Deutschland | nein, max. 10 Abfragen/min | Verspätungsgründe, Gleise, Ausfälle |
| DB Timetables | Deutschland | `DB_CLIENT_ID`, `DB_API_KEY` | wie oben, offizieller Weg, ersetzt DBF |
| transport.opendata.ch | Schweiz | nein | Prognose, Auslastung, Wagenreihung |
| Digitraffic | Finnland | nein | Ist-Zeiten, Ursachen-Codes, Fahrzeugnummern |
| Entur | Norwegen | nein | Ist-Zeiten, Störungsmeldungen |
| iRail | Belgien | nein | Verspätung, Gleis, Störungen, Fahrzeugnummern |
| Irish Rail | Irland | nein | Verspätung, Ist-Zeiten |
| VAO Start | Österreich | `VAO_ACCESS_ID`, `VAO_BASE_URL` | Echtzeit ÖBB (Vertrag nötig, 100 Abfragen/Tag) |
| National Rail Darwin | Großbritannien | `RDM_KEY` | Prognose, Gleise, Gründe, ungetestet |
| Trafikverket | Schweden | `TRAFIKVERKET_KEY` | Ist-Zeiten, Prognose, Gleise, Gründe, ungetestet |

## Ehrlichkeitsregeln
- Jede Zeit weiß, woher sie kommt: gemessen, Prognose, hochgerechnet oder nur Sollfahrplan.
- Abgeleitetes (Wende, Verspätungsort) ist als Ableitung gekennzeichnet, nie als Meldung.
- Pünktlich heißt null Minuten. Ab einer Minute ist die Zeit rot.
- Eine Zugnummer ist keine Linie. Ist die Linie unbekannt, steht nur die Gattung da.
- Typische Wagen und Fotos sind als typisch beschriftet, nie als der Zug von heute.
- Demodaten sind immer als solche beschriftet und werden nie mit echten Daten gemischt.

## Gestaltung
- **Vorbild:** Klarheit der SBB, Aufbau von ÖBB Scotty, dazu Europablau. Hell und dunkel gleichwertig.
- **Farben:** Europablau `#003399`, Gelb `#FFCC00`, Tinte `#0B1B4D`, Papier `#FFFFFF`, Signalgrün `#0A7446`, Signalrot `#C8102E`.
- **Kein EU-Emblem:** Die zwölf Sterne sind geschützt und würden eine Billigung vortäuschen, die es nicht gibt.
- **Schrift:** Sofia Sans (Text, Zeiten) und Sofia Sans Condensed (Tabellen, Zugnummern). Entworfen für das Leitsystem der Stadt Sofia, deckt Latein, Kyrillisch und Griechisch ab.
- **Aufbau:** Zeilen mit Haarlinien statt Karten. Alles linksbündig an einer Zeitspalte. Eine auffällige Fläche pro Seite, der Rest ruhig.
- **Desktop:** Suche und Liste links, Detail rechts.

## Architektur
React-Oberfläche (statisch, PWA) → eine Serverfunktion `/api/*` → Adapter je Quelle → einheitliches Format (`shared/types.ts`). Gleicher Code läuft lokal, auf Vercel und im Demomodus im Browser.
