# Zusammenfassung

**RailMatrix** ist eine Zugauskunft für Europa als Web-App: https://railmatrix.vercel.app
**Teilstrecke** ist ein getrenntes Werkzeug zum Teilen von Tickets: https://teilstrecke.vercel.app

## Was fertig ist

- Live-Ansicht wie bei einer Fluglinie, Benachrichtigungen, Warnung vor Umwegen und geteilten Zügen.
- „Wohin willst du heute?“ mit 480 Orten, auch als Zwischenstopp für Interrail.
- Einstellungen mit 26 Sprachen und eine Hilfe für alle, die noch nie Zug gefahren sind.
- Verbindungen, Bahnhofstafeln, Zuglauf, „Gestrandet?“, gespeicherte Reisen.
- Beim Zug: Ort und Grund der Verspätung, Wende, Fotos, Wagen, Wahrzeichen an der Strecke und ein Vergleich der Quellen.
- Karte im Vollbild mit Gleisen, Zügen, Satellit und 3D. Dazu „Wie weit komme ich?“ für 1 bis 8 Stunden.
- Reisetagebuch mit Kilometern, Fahrzeit und Ländern. Auf Wunsch mit verschlüsseltem Konto.
- Linien statt Zugnummern. Ab einer Minute zu spät ist die Zeit rot.
- Teilstrecke kennt KlimaTicket Ö, Deutschland-Ticket und GA und zeigt, was noch fehlt. Wien–Budapest: 20 € ab der Grenze.

## Geprüft

- Elf Prüf- und Verbesserungsrunden (`PROGRESS.md`), 129 Tests, Build und Typprüfung ohne Fehler.
- Handy und Desktop, hell und dunkel, mit echten Zügen aus Österreich, Deutschland, der Schweiz, Belgien und Finnland.
- Nicht geprüft: eine Benachrichtigung auf einem echten Handy, die App-Quelltexte in `native/`, die Übersetzungen durch Muttersprachler, ein echtes iPhone, und das Satellitenbild innerhalb der App.

## Was fehlt

| Lücke | Was hilft |
|---|---|
| Echtzeit und Gründe im österreichischen Inlandsverkehr | Vertrag mit der Verkehrsauskunft Österreich, dann `VAO_ACCESS_ID` und `VAO_BASE_URL` eintragen |
| Echtzeit und Gründe in Großbritannien | Kostenloser Schlüssel von raildata.org.uk als `RDM_KEY` |
| Echtzeit und Gründe in Schweden | Kostenloser Schlüssel von data.trafikverket.se als `TRAFIKVERKET_KEY` |
| Wagenreihung von heute außerhalb von CH, BE und FI | Keine offene Quelle, deshalb der Link zu vagonWEB |
| Sektor, Ziel je Wagen und Auslastung bei der ÖBB | Anfrage an die ÖBB, Entwurf im Konzept |
| Anzeige am Sperrbildschirm am iPhone | Echte App, Quelltext liegt in `native/` |
| KI bei den Ideen | Karte im Vercel-Konto hinterlegen, dann ist das Gratisguthaben frei |
| Viele Nutzer | Mengen mit Transitous absprechen |

Die drei Anbindungen sind geschrieben, aber ohne Zugang ungetestet. Stand je Land: in der App über das Zahnrad.

## Betrieb

Vercel ist nicht mit GitHub verbunden. Ein Push stellt deshalb noch nichts online. Schlüssel gehören nur in die Umgebungsvariablen von Vercel.
