# Entscheidungen

| Thema | Entscheidung | Warum |
|---|---|---|
| Basisquelle | Transitous (MOTIS 2) | Einzige offene Auskunft, die ganz Europa samt Routing und Echtzeit abdeckt |
| Nationale Quellen | Ergänzen und überstimmen die Basis im jeweiligen Land | Näher am Betrieb, nennen Gründe und aktuelle Gleise |
| Quellen, die wir nicht nutzen | bahn.de-Backend, bahn.expert, interne Scotty-Schnittstelle | Nicht öffentlich freigegeben oder gesperrt. Sperren umgehen wir nicht |
| Wende | Abgeleitet aus Gleis, Linie, Betreiber, Gegenrichtung. Bestätigt, wo Fahrzeugnummern offen sind (FI, BE) | Keine offene europaweite Quelle. Unsicherheit wird angezeigt |
| Verspätungsort | Aus dem Verlauf der Ist-Zeiten berechnet | Funktioniert in jedem Land mit Echtzeit, auch ohne gemeldeten Grund |
| Karte | Eigene Karte aus Natural Earth mit Schienennetz | Kein Kartendienst, schnell, offline, passt zum Aussehen |
| Oberfläche | React und Vite, eine Serverfunktion | Klein, schnell, läuft überall |
| Navigation | Adressen mit `#/` | Teilbare Links, funktioniert auch offline ohne Serverregeln |
| Bahnhofskennungen | Name und Lage gelten, Kennungen werden nachgeschlagen | Kennungen wechseln mit dem Fahrplanjahr |
| Fernbusse | Standardmäßig aus, einschaltbar | Es ist eine Bahn-App |
| Konto, Ticketkauf, Push | Nicht enthalten | Keine offene Schnittstelle bzw. bräuchte Konto und Server-Speicher |
| Lizenz | MIT, nicht kommerziell betrieben | Voraussetzung für die Nutzung von Transitous |
