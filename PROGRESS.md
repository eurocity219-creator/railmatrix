# Fortschritt

| Phase | Stand |
|---|---|
| 1 Konzept und Architektur | fertig: `SPEC.md`, `DECISIONS.md` |
| 2 Aufbau | fertig: alle Ansichten, 11 Quellen (3 davon warten auf einen Zugang), Demonetz, 70 Tests |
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

**Runde 9, Wünsche vom 31. Dezember.** Neu: große Karte, Reichweite, Reisetagebuch, Konto, Fotos und Wagen, Linien statt Zugnummern, Rot ab einer Minute, Gegenprüfung. Live geprüft und dabei behoben:
- Die Linie steckt in der Fahrtkennung der ÖBB. Seitdem stimmen auch REX 3 oder CJX 9, die vorher nur „REX“ hießen.
- Bei geteilten Zügen fehlte der Gleisverlauf hinter der Grenze. Der ICE 113 München–Wien kam so auf 153 statt 727 Kilometer.
- Der RJX 269 endete auf der Tafel in Hegyeshalom, jetzt in Budapest. Kurswagen erscheinen nicht mehr als eigene Züge.
- Alter Lötschbergtunnel und Basistunnel werden unterschieden, geprüft an IC 8 und RE 1.
- Fotos kamen von einem zweiten Wikimedia-Server, den die Sicherheitsregel sperrte. Alle 62 Dateien und Lizenzen einzeln geprüft.
- Konto lokal mit zwei Geräten durchgespielt, der Speicher auf Vercel über `/api/health`.
- Die große Karte mit echten Kacheln von Zürich gerendert, weil der Testbrowser kein WebGL2 hat.

**Runde 10, Teilstrecke mit Karten.** KlimaTicket Ö, Deutschland-Ticket und GA werden erkannt, dazu der Fixpreis START KlimaTicket Mix der MÁV. Live geprüft und dabei behoben:
- Über Sopron kam zuerst nichts. Der ungarische Intercity endet in Budapest-Kelenföld, nach Keleti gefragt schickte die Auskunft über internationale Züge. Jetzt gefunden: Wien 10:23, IC 995, Kelenföld 14:32.
- Wien–München mit beiden Karten: RJX bis Salzburg, dann RE 5, ganz ohne weiteres Ticket.
- „Ab 08:00“ meinte die Zeit am Gerät, jetzt die am Startbahnhof.
- Tickets über mehrere Länder wurden auch dann als ungeprüft markiert, wenn gar nicht in diesem Land geteilt wurde.
- Zürich–Wien mit GA und KlimaTicket zeigte eine Lücke bei Buchs, weil der Bahnhof dort nur „Buchs“ heißt. Grenzbahnhöfe werden jetzt an der Lage erkannt.
- Dabei 126 Bahnhöfe an Grenzen durchgeprüft: Elf lagen auf der vereinfachten Karte im falschen Land, etwa Brennero und St. Margrethen. Behoben, wirkt auch in RailMatrix.

**Runde 11, Reisebegleiter.** Live-Ansicht im Stil einer Bordkarte, Benachrichtigungen, Warnung vor dem falschen Zug, Ideen, Fakten je Zug, 26 Sprachen, Quelltext für iPhone und Android. Mit echten Daten geprüft und dabei behoben:
- Wien Meidling, 4. Jänner 2027: RJ 112 über Graz und Villach wird als Umweg erkannt, 189 Minuten länger als der RJX 62. RJX 862/62 und RJX 861/61 stehen als geteilte Züge auf der Tafel.
- Gekuppelte Züge mit zwei Nummern fehlten, wenn einer schon am gemeinsamen Halt endet (RJX 562 bis Innsbruck, RJX 162 bis Zürich).
- Manche Quellen schreiben den Sektor ans Gleis („8A-B“). Das galt vorher als Gleiswechsel, jetzt steht der Sektor eigens da.
- Die Fahrzeiten der Ideen enthielten das Warten auf den ersten Zug. Jetzt zählt die reine Fahrzeit, und Lille steht zwischen Brüssel und Paris an erster Stelle.
- Alle 26 Sprachen auf sechs Seiten und zwei Handybreiten auf Überlauf geprüft.

**Ruhe und Familie, 31. Dezember.** Ruhezone und Familienbereich bei ÖBB, DB, SBB, ČD, SNCF, Trenitalia, PKP, NS, Renfe, DSB, SJ, LNER und RegioJet, je mit Quelle. Bei der WESTbahn fand sich keine verlässliche Angabe, darum steht dort nichts. Dabei behoben:
- Die übliche Reihung des Railjets zeigte Rollstuhlplätze am falschen Wagen und die Ruhezone nur in der 1. Klasse.
- Über den Brenner fährt der neue Railjet. Dort standen Foto und Reihung des alten.

**Texte geprüft, 1. Jänner 2027.** Die Sätze zu 481 Orten und 242 Wahrzeichen stammten aus dem Wissen der KI. Jetzt vergleicht `/api/proof` Namen, Zahlen und Superlative mit dem Wikipedia-Artikel.
- Belegt und weiter gezeigt: 391 Ortstexte (60 davon auf den belegten Teil gekürzt) und 83 Texte zu Wahrzeichen. Überall sonst steht der Anfang des Artikels.
- 39 Artikel waren falsch zugeordnet, deshalb fehlten dort Bild und Text. Behoben.
- Alle praktischen Tipps (Gehzeiten, „das Schiff wartet“) sind weg. Die Reisewarnung zur Ukraine bleibt.
- Der Mala-Rijeka-Viadukt lag fast 10 km falsch, 16 weitere Brücken lagen ein Stück daneben. Jetzt gilt die Koordinate des Artikels.
- Neu: „Links in Fahrtrichtung“, aus Strecke und Koordinate berechnet. An drei Zügen mit der Landkarte verglichen.
- Grenze der Prüfung: Sie findet falsche Namen und Zahlen, aber keinen falschen Zusammenhang zwischen richtigen Wörtern.

**Neues Aussehen und Karte, 1. Jänner 2027.** Rückmeldung nach dem ersten Testen: Die Matrix mit Zeitachse ist nicht verständlich, die Koralmbahn fehlt auf der Karte.
- Matrix, Zeitachse und Balken sind weg. Jede Verbindung ist jetzt eine Karte: große Abfahrt, Dauer und Umstiege, große Ankunft, darunter Zug, Richtung und Gleis. Rot fährt weit, Blau fährt nah, S-Bahnen sind rund, Nachtzüge dunkel.
- Tage zum Durchwischen über der Liste. Reise, Zug und Live-Ansicht teilen sich dieselbe blaue Kopfkarte. Die angetippte Karte wächst beim Öffnen zu dieser Kopfkarte, Zurück führt an dieselbe Stelle.
- Neue Startseite mit gezeichnetem Plakat (`Scene.tsx`), bei Nacht mit Mond und leuchtenden Fenstern. Alle übrigen Seiten auf weißen Blättern.
- Kartennetz: Natural Earth endet um 2010. Es fehlten fast alle Neubaustrecken Europas, nicht nur die Koralmbahn. Die Hauptachsen kommen jetzt aus den Laufwegen von 2312 echten Fernzügen.
- 42 lange Tunnel liegen als eigenes Band auf der Karte, die ab 12 km in jeder Zoomstufe. Der Koralmtunnel stammt aus dem Laufweg des RJX 137 und misst 32,7 km (wirklich 32,9). Seine Portale lagen vorher bis zu 3 km falsch, ebenso bei Wienerwald, Guadarrama und Tauern.
- Ruhezone: Auf Wikimedia Commons gibt es kein Foto der Ruhezone im Railjet. Wagen 23 und 27 zeigen darum eine Zeichnung mit den Regeln, erst danach das Foto der normalen Klasse. Sobald ein freies Foto da ist, genügt `quiet: '<Datei>'` in `shared/rolling.ts`.
