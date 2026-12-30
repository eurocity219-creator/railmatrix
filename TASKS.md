# Aufgaben

Mängel aus den Prüfrunden 5 und 6, gefunden von drei getrennten Prüfern: Code und Daten (P), Gestaltung (U), Bedienung (T). Alle abgehakten Punkte sind im Code und, wo möglich, durch Tests in `tests/truth.test.ts` abgesichert.

## Falsche Auskünfte (P)
- [x] Ausgefallener Halt wurde als „pünktlich“ gezeigt, Teilausfall und Grund fehlten
- [x] Ohne Netz galten alte Zeiten als aktuell
- [x] Züge derselben Linie in Gegenrichtung wurden vertauscht
- [x] Belgische S-Bahnen bekamen Daten eines fremden Zuges
- [x] Verspätete Züge verschwanden zur Planzeit von der Tafel, Zusatzzüge fehlten
- [x] Ankunft und Abfahrt eines Halts entfallen jetzt getrennt (Zug beginnt oder endet heute hier)
- [x] „0 Minuten“ ohne Beleg galt als pünktlich
- [x] Spätere Halte behielten eine veraltete Hochrechnung
- [x] Warnung vor Folgeverspätung bei planmäßigem Betrieb
- [x] Stark verspäteter Zubringer wurde nicht gefunden, widerlegte Wende blieb stehen
- [x] Verschiedene Züge mit gleicher Kurznummer wurden zusammengelegt
- [x] Falscher Betriebstag nach Mitternacht (Schweiz, Norwegen)
- [x] Defekter Aufzug erschien als Verspätungsgrund
- [x] Verspätung wurde dem falschen Halt zugeschrieben
- [x] Zeitzonen bei „heute/morgen“, Uhrzeitwahl und Gemerktem
- [x] Karte unterschlug Züge derselben Linie
- [x] „Anschluss weg“ trotz gleichem Bahnsteig
- [x] Grenz- und Inselbahnhöfe lagen im falschen Land
- [x] Widerrufene Meldungen blieben stehen
- [x] Bahnhofstafeln zeigten nur einen Betreiber (Madrid nur Ouigo, Stockholm nur Snälltåget)
- [x] Fußweg von „Zürich HB“ nach „Zürich HB“

## Betrieb und Sicherheit (P)
- [x] Abrufgrenzen gelten über alle Serverinstanzen, Fehler werden kurz gemerkt, Abstand für iRail
- [x] Kartenausschnitt geprüft und gerastert, Grenze je Besucher, Abdeckung wird gemeinsam zwischengespeichert
- [x] Service Worker speichert keine Fehlerseiten, startet offline, räumt alte Versionen ab
- [x] Keine internen Fehlertexte nach außen, keine Schlüssel im Protokoll, strengere Inhaltsrichtlinie

## Gestaltung (U)
- [x] Matrix: Stunden standen versetzt, verschwanden beim Scrollen und wurden beim Nachladen unlesbar
- [x] Matrix: Verspätung als rotes Stück am Balken, „jetzt“-Marke, Schilder „zuerst da“, „am schnellsten“, „wenigste Umstiege“
- [x] Reise: doppelte Halte, Linie neben Linie, falscher Status bei Ausfall
- [x] Zuglauf: Ankunft am Ausstieg immer sichtbar, Prognose gestrichelt, Spaltenkopf
- [x] „Warum?“ zeigt den vollen Meldungstext und trennt Geschehenes von Erwartetem
- [x] Tafel: Spaltenköpfe, kurze Filter, „laut Plan“, rotes „fällt aus“
- [x] Karte: verspätete Züge rot, gewählter Zug samt Strecke gelb, Knöpfe nicht mehr verdeckt
- [x] Kleine Karten: Start und Ziel immer beschriftet
- [x] Trefferflächen mindestens 44 px, dunkles Aussehen bereinigt

## Bedienung (T)
- [x] Uhrzeit an der Tafel lässt sich am Stück eingeben
- [x] Enter nimmt den passenden Bahnhof, auch vor der Antwort
- [x] „Ändern“, „Nichts dabei?“ und „Zuletzt gesucht“ behalten Optionen und Zeit
- [x] Demo und echte Daten stehen nie nebeneinander
- [x] Kaputte Links zeigen eine Meldung statt endlos zu laden
- [x] Nachgeladene Zeilen, Kartenausschnitt und Fokus bleiben erhalten
- [x] Derselbe Bahnhof steht nicht mehr doppelt in Gemerkt

## Offen, braucht jemanden mit Zugang
- [ ] Echtzeit im Inland Österreichs: Vertrag mit VAO Start, danach `VAO_ACCESS_ID` und `VAO_BASE_URL` setzen und den Adapter prüfen
- [ ] DB Timetables: kostenloser Schlüssel, ersetzt DBF mit seinen 10 Abrufen je Minute
- [ ] Schweden (Trafikverket) und Großbritannien (National Rail): kostenlose Schlüssel, Adapter fehlen noch
- [ ] Portugal, Bulgarien, Griechenland: keine offene Echtzeitquelle gefunden, dort bleibt es beim Fahrplan
- [ ] Serbien: im europäischen Datensatz fehlen die Inlandszüge
- [ ] Test auf einem echten iPhone
- [ ] Bei mehr als etwa 700 Suchen am Tag vorher mit Transitous abstimmen
