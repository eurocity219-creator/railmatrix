# Fortschritt

| Phase | Stand |
|---|---|
| 1 Konzept und Architektur | fertig: `SPEC.md`, `DECISIONS.md` |
| 2 Aufbau | fertig: alle Ansichten, 9 Quellen, Demonetz, 44 Tests |
| 3 Prüfrunden | siehe unten |

## Prüfrunden

**Runde 1, Grundfunktion (Demo, Handy und Desktop, hell und dunkel).** Fußzeile der Ergebnisliste neu geordnet, Ziffern enger, Verspätungslinie nur wo es Verspätung gibt, Karten-Beschriftung ohne Überlappung, Frage „Warum später?“ für künftige Verspätungen, Demo-Verspätungen glaubwürdiger.

**Runde 2, erste echte Daten.** Falsche Warnung „Anschluss weg“ behoben (Fußweg war doppelt gerechnet). Bahnhöfe werden über Name und Lage statt über Koordinaten gesucht. Zugnamen vereinheitlicht („EuroNight 50462“ ist „EN 50462“, „RE5 (79004)“ ist „RE 5“). Fernbusse standardmäßig aus. Zeitachse in Ortszeit.

**Runde 3, echte Tafeln aus acht Bahnhöfen.** Doppelte Züge aus mehreren Datensätzen zusammengelegt. Eigene Tafeln für Finnland und Norwegen ergänzt. Karte von 900 KB auf 100 KB verkleinert. Verbindungsliste ohne Streckengeometrie. Rückfall für Belgien, wenn der Zuglauf-Dienst ausfällt.

**Runde 4, echte verspätete Züge.** Namen aus Berlin, Italien und Norwegen lesbar. Zu frühe Ankunft zählt nicht mehr als aufgeholte Verspätung. Wende nur noch bei gleichem Gleis, Gegenrichtung oder einzigem passenden Zug. Alle Uhrzeiten in der Zeitzone des Bahnhofs. Geteilte Durchgangszüge werden als ein Zug gezeigt.

**Runde 5, drei unabhängige Prüfer, erster Teil.** 25 Datenfehler (Code-Prüfer) und 25 Gestaltungsmängel (UX-Prüfer) behoben. Dazu das neue Aussehen in Europablau, die neu gebaute Matrix, „Gestrandet?“, Interrail-Hinweise und die gemessene Echtzeit-Abdeckung je Land. Einzelheiten in `TASKS.md`.

**Runde 6, Bedienung.** 25 Funde des Testers behoben, seine Kernprüfungen danach wiederholt.

**Runde 7, Europa außerhalb von DACH.** 30 Länder gemessen. Größter Fund: Bahnhofstafeln zeigten nur einen Betreiber, weil jeder seinen Bahnhof getrennt führt. Irland mit Echtzeit ergänzt. Verbindungen Paris–Rom, Budapest–Warschau, Amsterdam–Barcelona, Stockholm–Kopenhagen und Sinsheim–Zürich live geprüft. Zugnamen aus Polen, Italien, Spanien, Schweden und Irland gekürzt.

**Runde 8, Teilstrecke im echten Browser.** Beim RJX 269 Wien–Budapest schlug das Werkzeug keine Trennstelle vor, weil Hegyeshalom dort nur ein Betriebshalt ist. Jetzt zählt der erste echte Halt nach der Grenze, also Mosonmagyaróvár. Für den erlaubten Weg mit Umsteigen werden auch die Halte danach geprüft und Inlandszüge streng erkannt: Ein an der Grenze abgeschnittener RJX galt kurz fälschlich als Inlandszug.
