# Fortschritt

| Phase | Stand |
|---|---|
| 1 Konzept und Architektur | fertig: `SPEC.md`, `DECISIONS.md` |
| 2 Aufbau | fertig: alle Ansichten, 7 Quellen, Demonetz, Tests |
| 3 Prüfrunden | siehe unten |

## Prüfrunden

**Runde 1, Grundfunktion (Demo, Handy und Desktop, hell und dunkel).** Fußzeile der Ergebnisliste neu geordnet, Ziffern enger, Verspätungslinie nur wo es Verspätung gibt, Karten-Beschriftung ohne Überlappung, Frage „Warum später?“ für künftige Verspätungen, Demo-Verspätungen glaubwürdiger.

**Runde 2, erste echte Daten.** Falsche Warnung „Anschluss weg“ behoben (Fußweg war doppelt gerechnet). Bahnhöfe werden über Name und Lage statt über Koordinaten gesucht. Zugnamen vereinheitlicht („EuroNight 50462“ ist „EN 50462“, „RE5 (79004)“ ist „RE 5“). Fernbusse standardmäßig aus. Zeitachse in Ortszeit.

**Runde 3, echte Tafeln aus acht Bahnhöfen.** Doppelte Züge aus mehreren Datensätzen zusammengelegt. Eigene Tafeln für Finnland und Norwegen ergänzt. Karte von 900 KB auf 100 KB verkleinert. Verbindungsliste ohne Streckengeometrie. Rückfall für Belgien, wenn der Zuglauf-Dienst ausfällt.

**Runde 4, echte verspätete Züge.** Namen aus Berlin, Italien und Norwegen lesbar. Zu frühe Ankunft zählt nicht mehr als aufgeholte Verspätung. Wende nur noch bei gleichem Gleis, Gegenrichtung oder einzigem passenden Zug. Alle Uhrzeiten in der Zeitzone des Bahnhofs. Geteilte Durchgangszüge werden als ein Zug gezeigt.
