# RailMatrix: Spezifikation

**Aufgabe:** Eine Zugauskunft für ganz Europa, die drei Fragen beantwortet: Wie komme ich hin? Ist mein Zug pünktlich? Und wenn nicht: warum?

## Wer sie benutzt
Reisende am Bahnsteig (iPhone, eine Hand, wenig Zeit) und Leute, die es genau wissen wollen (Zuglauf, Wende, Datenquelle).

## Kernfunktionen
1. **Verbindungssuche** von Tür zu Tür oder Bahnhof zu Bahnhof, mit Via, Verkehrsmitteln, Umstiegen, Umsteigezeit, Rollstuhl, Rad, ohne Reservierungspflicht.
2. **Matrix-Ansicht:** Alle Verbindungen liegen auf derselben Zeitachse. Man sieht auf einen Blick, welche früher ankommt, wo man wartet und was sich verschiebt. Das ist das Erkennungszeichen der App.
3. **Verbindungsdetail** mit Anschlussprüfung (hält, knapp, verpasst), Alternativen und Merken.
4. **Zugdetail:** Zuglauf mit Soll und Ist, Verspätungslinie, "Warum?", Herkunft und Wende, nächste Fahrt, Wagenreihung (CH), Meldungen, Quellenvergleich.
5. **Abfahrt und Ankunft** jedes Bahnhofs. Abfahrt gelb, Ankunft weiß, wie auf den Aushängen.
6. **Bahnkarte** mit fahrenden Zügen auf dem Schienennetz.
7. **Gemerkt:** Bahnhöfe, Strecken, Reisen mit Live-Stand, auch offline lesbar.
8. **Datenlage:** welche Quelle antwortet gerade, was kann sie, was fehlt.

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
| VAO Start | Österreich | `VAO_ACCESS_ID`, `VAO_BASE_URL` | Echtzeit ÖBB (Vertrag nötig, 100 Abfragen/Tag) |

## Ehrlichkeitsregeln
- Jede Zeit weiß, woher sie kommt: gemessen, Prognose, hochgerechnet oder nur Sollfahrplan.
- Abgeleitetes (Wende, Verspätungsort) ist als Ableitung gekennzeichnet, nie als Meldung.
- Demodaten sind immer als solche beschriftet und werden nie mit echten Daten gemischt.

## Gestaltung
- **Vorbild:** Aushangfahrplan und Bahnsteiganzeiger. Hell = gelber Aushang, dunkel = blaue Anzeigetafel.
- **Farben:** Aushanggelb `#FFD51E`, Fahrplanblau `#12235A`, Papier `#FFFFFF`, Bahnsteig `#EDF0F7`, Signalgrün `#0A7446`, Signalrot `#C8102E`.
- **Schrift:** Sofia Sans (Text, Zeiten) und Sofia Sans Condensed (Tabellen, Zugnummern). Entworfen für das Leitsystem der Stadt Sofia, deckt Latein, Kyrillisch und Griechisch ab.
- **Aufbau:** Zeilen mit Haarlinien statt Karten. Alles linksbündig an einer Zeitspalte. Eine auffällige Fläche pro Seite (gelb), der Rest ruhig.
- **Desktop:** Suche und Liste links, Detail rechts.

## Architektur
React-Oberfläche (statisch, PWA) → eine Serverfunktion `/api/*` → Adapter je Quelle → einheitliches Format (`shared/types.ts`). Gleicher Code läuft lokal, auf Vercel und im Demomodus im Browser.
