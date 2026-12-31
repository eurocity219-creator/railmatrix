# Zusammenfassung

**RailMatrix** ist eine Zugauskunft für Europa als Web-App: https://railmatrix.vercel.app
**Teilstrecke** ist ein getrenntes Werkzeug zum Teilen von Tickets: https://teilstrecke.vercel.app

## Was fertig ist

- Verbindungen, Bahnhofstafeln, Zuglauf, „Gestrandet?“, gespeicherte Reisen.
- Beim Zug: Ort und Grund der Verspätung, Wende, Fotos, Wagen, Wahrzeichen an der Strecke und ein Vergleich der Quellen.
- Karte im Vollbild mit Gleisen, Zügen, Satellit und 3D. Dazu „Wie weit komme ich?“ für 1 bis 8 Stunden.
- Reisetagebuch mit Kilometern, Fahrzeit und Ländern. Auf Wunsch mit verschlüsseltem Konto.
- Linien statt Zugnummern. Ab einer Minute zu spät ist die Zeit rot.

## Geprüft

- Neun Prüf- und Verbesserungsrunden (`PROGRESS.md`), 70 Tests, Build und Typprüfung ohne Fehler.
- Handy und Desktop, hell und dunkel, mit echten Zügen aus Österreich, Deutschland, der Schweiz, Belgien und Finnland.
- Nicht geprüft: ein echtes iPhone, und das Satellitenbild innerhalb der App.

## Was fehlt

| Lücke | Was hilft |
|---|---|
| Echtzeit und Gründe im österreichischen Inlandsverkehr | Vertrag mit der Verkehrsauskunft Österreich, dann `VAO_ACCESS_ID` und `VAO_BASE_URL` eintragen |
| Echtzeit und Gründe in Großbritannien | Kostenloser Schlüssel von raildata.org.uk als `RDM_KEY` |
| Echtzeit und Gründe in Schweden | Kostenloser Schlüssel von data.trafikverket.se als `TRAFIKVERKET_KEY` |
| Wagenreihung von heute außerhalb von CH, BE und FI | Keine offene Quelle, deshalb der Link zu vagonWEB |
| Viele Nutzer | Mengen mit Transitous absprechen |

Die drei Anbindungen sind geschrieben, aber ohne Zugang ungetestet. Stand je Land: in der App über das Zahnrad.

## Betrieb

Vercel ist nicht mit GitHub verbunden. Ein Push stellt deshalb noch nichts online. Schlüssel gehören nur in die Umgebungsvariablen von Vercel.
