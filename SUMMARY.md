# Zusammenfassung

**RailMatrix** ist eine Zugauskunft für Europa als Web-App: https://railmatrix.vercel.app
**Teilstrecke** ist ein getrenntes Werkzeug zum Teilen von Tickets: https://teilstrecke.vercel.app

## Was fertig ist

- Verbindungssuche mit Matrix-Ansicht, Bahnhofstafeln, Zuglauf, Karte, gespeicherte Fahrten, Einstellungen.
- Beim Zug: wo die Verspätung entstanden ist, der gemeldete Grund und aus welchem Zug er wendet. Jede Angabe nennt, ob sie gemeldet, berechnet oder nur Fahrplan ist.
- „Gestrandet?“ sucht Auswege mit Bus, Fernbus und mehr Umstiegen.
- Teilstrecke zeigt mögliche Trennstellen, die Regel des Landes und das Risiko. Preise trägt man selbst ein.

## Geprüft

- Acht Prüf- und Verbesserungsrunden. In den Runden 5 und 6 flossen die Funde von drei getrennten Prüfern ein (`PROGRESS.md`, `TASKS.md`).
- 44 Tests bestanden, Build und Typprüfung ohne Fehler, keine Konsolenfehler der App im Testbrowser.
- Ansichten für Handy und Desktop, hell und dunkel. Nicht auf einem echten iPhone geprüft.

## Was fehlt

| Lücke | Was hilft |
|---|---|
| Echtzeit im österreichischen Inlandsverkehr | Vertrag mit der Verkehrsauskunft Österreich, dann `VAO_ACCESS_ID` und `VAO_BASE_URL` eintragen. Anbindung ist geschrieben, aber ungetestet. |
| Echtzeit in Schweden und Großbritannien | Kostenlose Zugänge bei Trafikverket und National Rail, danach je eine Anbindung |
| Echtzeit in Portugal, Bulgarien, Griechenland | Keine offene Quelle gefunden |
| Inlandszüge in Serbien | Fehlen im Fahrplandatensatz |
| Viele Nutzer | Mengen mit Transitous absprechen oder einen eigenen Planer betreiben |
| Ticketpreise | Nicht eingebaut. Dafür braucht es Verträge mit Bahnen oder Händlern. |

Stand der Abdeckung je Land: in der App über das Zahnrad, Abschnitt „Woher die Daten kommen“.

## Betrieb

Vercel ist nicht mit GitHub verbunden. Ein Push stellt deshalb noch nichts online, bis das Repository in den Projekteinstellungen verbunden ist. Schlüssel gehören nur in die Umgebungsvariablen von Vercel.
