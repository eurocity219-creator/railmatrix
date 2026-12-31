# Entscheidungen

| Thema | Entscheidung | Warum |
|---|---|---|
| Basisquelle | Transitous (MOTIS 2) | Einzige offene Auskunft, die ganz Europa samt Routing und Echtzeit abdeckt |
| Nationale Quellen | Ergänzen und überstimmen die Basis im jeweiligen Land | Näher am Betrieb, nennen Gründe und aktuelle Gleise |
| Quellen, die wir nicht nutzen | bahn.de-Backend, bahn.expert, interne Scotty-Schnittstelle | Nicht öffentlich freigegeben oder gesperrt. Sperren umgehen wir nicht |
| Wende | Abgeleitet aus Gleis, Linie, Betreiber, Gegenrichtung. Bestätigt, wo Fahrzeugnummern offen sind (FI, BE) | Keine offene europaweite Quelle. Unsicherheit wird angezeigt |
| Verspätungsort | Aus dem Verlauf der Ist-Zeiten berechnet | Funktioniert in jedem Land mit Echtzeit, auch ohne gemeldeten Grund |
| Kleine Karte | Eigene Karte aus Natural Earth mit Schienennetz | Schnell, offline, passt zum Aussehen, Ersatz ohne WebGL2 |
| Große Karte | MapLibre mit eigenem Stil, Kacheln von OpenFreeMap | Genaue Gleise und Tunnel ohne Schlüssel und ohne Nutzerverfolgung |
| Satellit | EOX für Europa, basemap.at und swisstopo für das nahe Bild | Offen und ohne Schlüssel. EOX nur nicht kommerziell |
| Oberfläche | React und Vite, eine Serverfunktion | Klein, schnell, läuft überall |
| Navigation | Adressen mit `#/` | Teilbare Links, funktioniert auch offline ohne Serverregeln |
| Bahnhofskennungen | Name und Lage gelten, Kennungen werden nachgeschlagen | Kennungen wechseln mit dem Fahrplanjahr |
| Fernbusse | Standardmäßig aus, einschaltbar | Es ist eine Bahn-App |
| Konto | Schlüssel statt E-Mail und Passwort, Ende-zu-Ende-verschlüsselt | Keine Personendaten auf dem Server, nichts zu stehlen |
| Ticketkauf, Push | Nicht enthalten | Keine offene Schnittstelle bzw. bräuchte einen dauernd laufenden Dienst |
| Linien in Österreich | Aus der Fahrtkennung der ÖBB-Daten, ersatzweise nach Start und Ziel | Die ÖBB liefert als Namen nur die Zugnummer |
| vagonWEB | Nur verlinkt | Die Seite behält sich das automatische Auslesen vor |
| Fotos | Fest ausgewählte Dateien von Wikimedia Commons | Geprüfte Lizenz und passendes Motiv, die Suche dort ist unzuverlässig |
| Reichweite | Eigene Berechnung über Transitous, dazu ein Link zu Chronotrains | Aktueller Fahrplan statt fertiger Werte |
| Lizenz | MIT, nicht kommerziell betrieben | Voraussetzung für die Nutzung von Transitous |
| Bahnhofstafel | Alle Halte im Umkreis von 350 m statt einer Kennung | Jeder Betreiber führt seinen Bahnhof getrennt. Mit einer Kennung fehlen Renfe, SJ oder iryo |
| „0 Minuten Verspätung“ | Zählt nur kurz vor der Abfahrt als Prognose und überschreibt nie eine bekannte Verspätung | Manche Quellen melden 0 auch dann, wenn sie nichts wissen |
| Zwei Züge, gleiche Linie, gleiche Minute | Lieber keine Angabe als eine geratene | Falsche Echtzeit ist schlimmer als keine |
| Aussehen | Europablau und Gelb, ohne Sternenkranz | Wirkt europäisch, ohne eine Billigung durch die EU vorzutäuschen |
| Tickets teilen | Eigenes Werkzeug `split/` (Teilstrecke), nicht in RailMatrix | Neutrale Auskunft und Spartrick mit getrennten Verträgen passen nicht zusammen |
| Preise | Nicht enthalten | Keine Bahn gibt sie offen und erlaubt weiter |
