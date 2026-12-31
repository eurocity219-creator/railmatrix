/** Zugnamen und was dahintersteckt. */
export type NameKind = 'person' | 'river' | 'lake' | 'mountain' | 'region' | 'city' | 'castle' | 'myth' | 'animal' | 'plant' | 'work' | 'history' | 'people' | 'other'

export interface TrainName {
  /** as printed, correct diacritics and case: "Kálmán Imre" */
  name: string
  /** other spellings, e.g. German form */
  also?: string[]
  kind: NameKind
  de: string
  en: string
  /** exact title of the German Wikipedia article about the THING (not the train), for photo and more text */
  wiki?: string
  /** exact title of the English Wikipedia article if there is no German one */
  wikiEn?: string
}

type Extra = { wikiEn?: string; also?: string[] }

function t(name: string, kind: NameKind, de: string, en: string, wiki?: string, extra: Extra = {}): TrainName {
  return { name, kind, de, en, ...(wiki ? { wiki } : {}), ...extra }
}

export const TRAIN_NAMES: TrainName[] = [
  // Österreich
  t('Millstätter See', 'lake', 'See in Oberkärnten, zweitgrößter des Bundeslands und beliebtes Badeziel.', 'A lake in Carinthia, southern Austria, popular for summer swimming.', 'Millstätter See'),
  t('Wörthersee', 'lake', 'Größter See Kärntens zwischen Klagenfurt und Velden; die Bahn fährt direkt am Ufer entlang.', 'The largest lake in Carinthia, Austria. The railway runs right along its shore.', 'Wörthersee'),
  t('Drava', 'river', 'Die Drau fließt von Südtirol durch Kärnten, Slowenien und Kroatien zur Donau.', 'The Drava river flows from northern Italy through Austria, Slovenia and Croatia to the Danube.', 'Drau', { also: ['Drau', 'Dráva'] }),
  t('Hohensalzburg', 'castle', 'Die Festung Hohensalzburg thront über der Altstadt von Salzburg.', 'The big medieval fortress on the hill above the old town of Salzburg, Austria.', 'Festung Hohensalzburg'),
  t('Großglockner', 'mountain', 'Mit 3798 Metern der höchste Berg Österreichs.', 'At 3,798 meters (12,461 feet) it is the highest mountain in Austria.', 'Großglockner'),
  t('Dachstein', 'mountain', 'Gletscherbedecktes Kalkmassiv zwischen Oberösterreich, Salzburg und der Steiermark.', 'A glacier-topped limestone mountain range in the middle of Austria.', 'Dachsteingebirge'),
  t('Schladming', 'city', 'Stadt im steirischen Ennstal, bekannt für Skisport und das Nachtrennen auf der Planai.', 'A ski town in Styria, Austria, known for its World Cup night slalom.', 'Schladming'),
  t('Transalpin', 'other', '„Über die Alpen“: traditionsreiche Verbindung zwischen Österreich und der Schweiz über den Arlberg.', '"Across the Alps": a long-running scenic link between Austria and Switzerland over the Arlberg.', 'Arlbergbahn'),
  t('Emona', 'history', 'Name der römischen Stadt, aus der das heutige Ljubljana wurde.', 'The name of the Roman town that stood where Ljubljana, Slovenia, is today.', 'Emona'),
  t('Croatia', 'region', 'Lateinischer und englischer Name Kroatiens, Ziel des Zuges.', 'Croatia, the Adriatic country this train connects with.', 'Kroatien'),
  t('Mimara', 'person', 'Ante Topić Mimara, Kunstsammler; nach seiner Schenkung ist ein Museum in Zagreb benannt.', 'Ante Topić Mimara was an art collector; a museum in Zagreb holding his donation bears his name.', undefined, { wikiEn: 'Mimara Museum' }),
  t('Sava', 'river', 'Die Save fließt durch Slowenien, vorbei an Zagreb, und mündet in Belgrad in die Donau.', 'The Sava river flows through Slovenia, Zagreb and Belgrade into the Danube.', 'Save', { also: ['Save'] }),
  t('Agram', 'city', 'Alter deutscher Name für Zagreb, die Hauptstadt Kroatiens.', 'The old German name for Zagreb, the capital of Croatia.', 'Zagreb'),
  t('Vindobona', 'history', 'Name des römischen Militärlagers, aus dem Wien entstand.', 'The name of the Roman military camp that grew into Vienna.', 'Vindobona'),
  t('Johann Strauss', 'person', 'Wiener Komponist, der „Walzerkönig“ (An der schönen blauen Donau).', 'Viennese composer called the Waltz King, who wrote The Blue Danube.', 'Johann Strauss (Sohn)', { also: ['Johann Strauß'] }),
  t('Mozart', 'person', 'Wolfgang Amadeus Mozart, 1756 in Salzburg geborener Komponist.', 'Wolfgang Amadeus Mozart, the composer born in Salzburg in 1756.', 'Wolfgang Amadeus Mozart'),
  t('Franz Schubert', 'person', 'Wiener Komponist der Romantik, berühmt für seine Lieder.', 'Viennese composer of the Romantic era, famous for his songs.', 'Franz Schubert'),
  t('Anton Bruckner', 'person', 'Oberösterreichischer Komponist und Organist, bekannt für seine Sinfonien.', 'Austrian composer and organist from near Linz, known for his symphonies.', 'Anton Bruckner'),
  t('Gustav Mahler', 'person', 'Komponist und Operndirektor in Wien, in Böhmen geboren.', 'Composer and director of the Vienna opera, born in what is now the Czech Republic.', 'Gustav Mahler'),
  t('Robert Stolz', 'person', 'Österreichischer Komponist von Operetten und Schlagern, in Graz geboren.', 'Austrian composer of operettas and popular songs, born in Graz.', 'Robert Stolz'),
  t('Gustav Klimt', 'person', 'Wiener Maler des Jugendstils, berühmt für „Der Kuss“.', 'Viennese Art Nouveau painter, famous for The Kiss.', 'Gustav Klimt'),
  t('Sigmund Freud', 'person', 'Wiener Arzt und Begründer der Psychoanalyse.', 'Viennese doctor who founded psychoanalysis.', 'Sigmund Freud'),
  t('Blauer Enzian', 'plant', 'Alpenblume; der Name ist durch einen berühmten deutschen Fernzug bekannt.', 'The blue gentian, an Alpine flower. The name belonged to a famous German express.', 'Enziane'),
  t('Semmering', 'mountain', 'Alpenpass südlich von Wien; die Semmeringbahn ist UNESCO-Welterbe.', 'A mountain pass south of Vienna whose historic railway is a UNESCO World Heritage Site.', 'Semmering (Pass)'),
  t('Arlberg', 'mountain', 'Gebirgspass zwischen Tirol und Vorarlberg mit bekanntem Skigebiet.', 'A mountain pass and ski area in western Austria.', 'Arlberg'),
  t('Tauern', 'mountain', 'Gebirgszug der Zentralalpen; die Tauernbahn quert ihn zwischen Salzburg und Kärnten.', 'A high range of the Austrian Alps, crossed by rail between Salzburg and Carinthia.', 'Tauern'),
  t('Wiener Walzer', 'work', 'Der Wiener Walzer, Tanz im Dreivierteltakt; Name eines Nachtzugs ab Wien.', 'The Viennese waltz, a dance in three-quarter time, used for a night train from Vienna.', 'Wiener Walzer'),
  t('Allegro', 'work', 'Musikalische Tempobezeichnung für „schnell und heiter“.', 'A musical term meaning fast and lively.', 'Tempo (Musik)'),
  // Ungarn
  t('Kálmán Imre', 'person', 'Emmerich Kálmán, ungarischer Operettenkomponist („Die Csárdásfürstin“).', 'Imre Kálmán, Hungarian composer of operettas popular in Vienna and on Broadway.', 'Emmerich Kálmán', { also: ['Emmerich Kálmán', 'Imre Kálmán'] }),
  t('Tisza', 'river', 'Die Theiß, der große Fluss im Osten Ungarns.', 'The Tisza, the main river of eastern Hungary.', 'Theiß'),
  t('Szamos', 'river', 'Die Somesch (Szamos) fließt aus Siebenbürgen in die Theiß.', 'A river flowing from Transylvania in Romania into the Tisza in Hungary.', 'Someș'),
  t('Körös', 'river', 'Die Körös (Kreisch) ist ein Nebenfluss der Theiß im Südosten Ungarns.', 'A tributary of the Tisza in southeastern Hungary.', 'Körös (Fluss)'),
  t('Maros', 'river', 'Die Mieresch (Maros) kommt aus Siebenbürgen und mündet bei Szeged in die Theiß.', 'A river from Transylvania that joins the Tisza at Szeged, Hungary.', 'Mureș (Fluss)', { also: ['Mures'] }),
  t('Mura', 'river', 'Die Mur entspringt in Salzburg, fließt durch Graz und mündet in die Drau.', 'A river rising in Austria that flows through Graz and into the Drava.', 'Mur (Fluss)', { also: ['Mur'] }),
  t('Latorca', 'river', 'Fluss in der Karpatenukraine und der Ostslowakei.', 'A river in western Ukraine and eastern Slovakia.', 'Latorica'),
  t('Hernád', 'river', 'Die Hornád fließt aus der Slowakei nach Ungarn, vorbei an Košice.', 'A river flowing from Slovakia past Košice into Hungary.', 'Hornád'),
  t('Rába', 'river', 'Die Raab fließt von Österreich nach Győr in die Donau.', 'A river flowing from Austria to the Hungarian city of Győr.', 'Raab (Fluss)'),
  t('Dacia', 'history', 'Antikes Land und römische Provinz auf dem Gebiet des heutigen Rumänien.', 'The ancient land and Roman province where Romania is today.', 'Dakien'),
  t('Corvina', 'history', 'Die Bibliotheca Corviniana, berühmte Büchersammlung von König Matthias Corvinus.', 'Named after the famous Renaissance library of Hungarian King Matthias Corvinus.', 'Bibliotheca Corviniana'),
  t('Hortobágy', 'region', 'Steppenlandschaft (Puszta) in Ostungarn, Nationalpark und Welterbe.', 'The great grassland plain of eastern Hungary, a national park and World Heritage Site.', 'Hortobágy'),
  t('Hargita', 'mountain', 'Vulkangebirge in Siebenbürgen im Szeklerland.', 'A volcanic mountain range in Transylvania, Romania, home to many Hungarians.', 'Harghita-Gebirge'),
  t('Transilvania', 'region', 'Siebenbürgen, historische Region im Zentrum Rumäniens.', 'Transylvania, the historic region in the middle of Romania.', 'Siebenbürgen'),
  t('Balaton', 'lake', 'Der Plattensee, größter See Mitteleuropas.', 'Lake Balaton in Hungary, the largest lake in Central Europe.', 'Plattensee'),
  t('Citadella', 'castle', 'Die Zitadelle auf dem Gellértberg in Budapest.', 'The fortress on top of Gellért Hill in Budapest.', 'Zitadelle (Budapest)'),
  t('Lehár', 'person', 'Franz Lehár, Operettenkomponist („Die lustige Witwe“).', 'Franz Lehár, composer of the operetta The Merry Widow.', 'Franz Lehár', { also: ['Lehár Ferenc'] }),
  t('Csárdás', 'work', 'Ungarischer Volkstanz mit langsamem Beginn und schnellem Ende.', 'A Hungarian folk dance that starts slow and ends very fast.', 'Csárdás'),
  t('Rákóczi', 'person', 'Franz II. Rákóczi führte 1703–1711 den ungarischen Aufstand gegen die Habsburger.', 'Francis II Rákóczi led a Hungarian uprising against Habsburg rule from 1703 to 1711.', 'Franz II. Rákóczi'),
  t('Bartók Béla', 'person', 'Ungarischer Komponist und Volksmusikforscher.', 'Hungarian composer who also collected folk music.', 'Béla Bartók', { also: ['Béla Bartók'] }),
  t('Liszt Ferenc', 'person', 'Franz Liszt, Komponist und Klaviervirtuose.', 'Franz Liszt, the composer and star pianist of the 19th century.', 'Franz Liszt', { also: ['Franz Liszt'] }),
  t('Kodály Zoltán', 'person', 'Ungarischer Komponist und Musikpädagoge.', 'Hungarian composer and music teacher.', 'Zoltán Kodály', { also: ['Kodály'] }),
  t('Semmelweis Ignác', 'person', 'Arzt, der die Händehygiene gegen das Kindbettfieber durchsetzte.', 'The doctor who showed that washing hands saves mothers from childbed fever.', 'Ignaz Semmelweis', { also: ['Semmelweis'] }),
  t('Báthory', 'person', 'Ungarisches Adelsgeschlecht; Stephan Báthory wurde König von Polen.', 'A Hungarian noble family; Stephen Báthory became King of Poland.', 'Báthory'),
  t('Hungária', 'region', 'Lateinischer Name für Ungarn.', 'The Latin name for Hungary.', 'Ungarn', { also: ['Hungaria'] }),
  t('Avas', 'mountain', 'Hausberg der Stadt Miskolc mit Aussichtsturm.', 'A hill with a lookout tower in the city of Miskolc, Hungary.', undefined, { wikiEn: 'Avas' }),
  t('Mecsek', 'mountain', 'Mittelgebirge oberhalb der Stadt Pécs in Südungarn.', 'A range of hills above the city of Pécs in southern Hungary.', 'Mecsek'),
  t('Mátra', 'mountain', 'Gebirge in Nordungarn mit dem höchsten Gipfel des Landes.', 'A range in northern Hungary with the highest peak in the country.', 'Mátra'),
  t('Bakony', 'mountain', 'Waldreiches Mittelgebirge nördlich des Plattensees.', 'Wooded hills north of Lake Balaton in Hungary.', 'Bakonywald'),
  t('Napfény', 'other', 'Ungarisch für „Sonnenschein“; Szeged gilt als Stadt des Sonnenscheins.', 'Hungarian for sunshine. Szeged is known as the City of Sunshine.', 'Szeged'),
  t('Savaria', 'history', 'Römischer Name der Stadt Szombathely in Westungarn.', 'The Roman name of the city of Szombathely in western Hungary.', 'Savaria'),
  t('Scarbantia', 'history', 'Römischer Name der Stadt Sopron.', 'The Roman name of the city of Sopron, near the Austrian border.', 'Sopron'),
  t('Arrabona', 'history', 'Römischer Name der Stadt Győr.', 'The Roman name of the city of Győr in Hungary.', 'Győr'),
  t('Somogy', 'region', 'Komitat in Südwestungarn mit der Hauptstadt Kaposvár.', 'A county in southwestern Hungary whose capital is Kaposvár.', 'Komitat Somogy'),
  t('Rippl-Rónai', 'person', 'József Rippl-Rónai, Maler aus Kaposvár.', 'József Rippl-Rónai, a painter born in Kaposvár, Hungary.', 'József Rippl-Rónai', { also: ['Rippl Rónai'] }),
  t('Nyírség', 'region', 'Sandige Landschaft im Nordosten Ungarns um Nyíregyháza.', 'A sandy region in northeastern Hungary around Nyíregyháza.', 'Nyírség'),
  t('Bereg', 'region', 'Historische Landschaft an der ungarisch-ukrainischen Grenze.', 'A historic region on the border of Hungary and Ukraine.', 'Komitat Bereg'),
  t('Borsod', 'region', 'Gegend um Miskolc in Nordostungarn.', 'The area around Miskolc in northeastern Hungary.', 'Komitat Borsod-Abaúj-Zemplén'),
  t('Pannónia', 'history', 'Römische Provinz Pannonien, heute vor allem Westungarn.', 'Pannonia, a Roman province covering much of today\'s western Hungary.', 'Pannonien', { also: ['Pannonia'] }),
  t('Helikon', 'myth', 'Der Berg der Musen; in Keszthely erinnert der Name an Dichtertreffen am Plattensee.', 'The mountain of the Muses in Greek myth; also the name of poet festivals in Keszthely, Hungary.', 'Helikon (Gebirge)'),
  // Tschechien und Slowakei
  t('Antonín Dvořák', 'person', 'Tschechischer Komponist („Aus der Neuen Welt“).', 'Czech composer of the New World Symphony, written in America.', 'Antonín Dvořák'),
  t('Bedřich Smetana', 'person', 'Tschechischer Komponist („Die Moldau“).', 'Czech composer of The Moldau.', 'Bedřich Smetana', { also: ['Smetana'] }),
  t('Leoš Janáček', 'person', 'Mährischer Komponist aus dem 19./20. Jahrhundert.', 'Czech composer from Moravia, known for his operas.', 'Leoš Janáček', { also: ['Janáček'] }),
  t('Alois Negrelli', 'person', 'Ingenieur aus Südtirol, baute Bahnen und plante den Suezkanal.', 'Engineer who built railways and drew up plans for the Suez Canal.', 'Alois Negrelli'),
  t('Jan Perner', 'person', 'Tschechischer Eisenbahningenieur der Pionierzeit.', 'A pioneer Czech railway engineer of the 1840s.', 'Jan Perner'),
  t('Valašský expres', 'region', 'Die Mährische Walachei, Berglandschaft im Osten Tschechiens.', 'The Wallachian Express, after a hill region in the east of the Czech Republic.', 'Mährische Walachei', { also: ['Valašský'] }),
  t('Vsacan', 'people', 'Ein Einwohner der Stadt Vsetín in der Mährischen Walachei.', 'A person from the town of Vsetín in the eastern Czech Republic.', 'Vsetín'),
  t('Ostravan', 'people', 'Ein Einwohner der Industriestadt Ostrava.', 'A person from Ostrava, the big industrial city in the east of the Czech Republic.', 'Ostrava'),
  t('Opavan', 'people', 'Ein Einwohner von Opava (Troppau).', 'A person from Opava, a city in Czech Silesia.', 'Opava'),
  t('Moravia', 'region', 'Mähren, der östliche Landesteil Tschechiens.', 'Moravia, the eastern part of the Czech Republic.', 'Mähren'),
  t('Silesia', 'region', 'Schlesien, Region in Polen und Tschechien.', 'Silesia, a region shared by Poland and the Czech Republic.', 'Schlesien'),
  t('Praha', 'city', 'Prag, Hauptstadt Tschechiens.', 'Prague, the capital of the Czech Republic.', 'Prag'),
  t('Porta Moravica', 'region', 'Die Mährische Pforte, ein alter Verkehrsweg zwischen Sudeten und Karpaten.', 'The Moravian Gate, an age-old natural passage between two mountain ranges.', 'Mährische Pforte'),
  t('Jižní expres', 'other', 'Tschechisch für „Südexpress“: die Linie Prag–Südböhmen–Linz.', 'Czech for Southern Express, the line from Prague through South Bohemia to Linz.', 'Südböhmen'),
  t('Metropolitan', 'other', 'Verbindet Metropolen wie Prag, Wien und Budapest.', 'Links big capital cities such as Prague, Vienna and Budapest.'),
  t('Vltava', 'river', 'Die Moldau, längster Fluss Tschechiens, fließt durch Prag.', 'The Vltava, the longest Czech river, flows through Prague.', 'Moldau (Fluss)', { also: ['Moldau'] }),
  t('Labe', 'river', 'Tschechischer Name der Elbe.', 'The Czech name of the Elbe river.', 'Elbe'),
  t('Bečva', 'river', 'Fluss im Osten Mährens, Nebenfluss der March.', 'A river in Moravia in the east of the Czech Republic.', 'Bečva'),
  t('Berounka', 'river', 'Fluss von Pilsen nach Prag, mündet in die Moldau.', 'A river running from Pilsen to Prague, where it meets the Vltava.', 'Berounka'),
  t('Jizera', 'river', 'Die Iser, Fluss aus dem Isergebirge in die Elbe.', 'A river from the northern Czech mountains to the Elbe.', 'Jizera'),
  t('Krakonoš', 'myth', 'Rübezahl, der sagenhafte Berggeist des Riesengebirges.', 'The legendary mountain spirit of the Giant Mountains on the Czech-Polish border.', 'Rübezahl'),
  t('Šumava', 'mountain', 'Der Böhmerwald an der Grenze zu Bayern und Österreich.', 'The Bohemian Forest, hills along the border with Germany and Austria.', 'Böhmerwald'),
  t('Beskyd', 'mountain', 'Die Beskiden, Gebirge der Westkarpaten.', 'The Beskids, a mountain range where Czechia, Poland and Slovakia meet.', 'Beskiden'),
  t('Radhošť', 'mountain', 'Berg in den Mährisch-Schlesischen Beskiden, Ort vieler Sagen.', 'A legendary peak in the Czech Beskid mountains.', 'Radhošť'),
  t('Praděd', 'mountain', 'Der Altvater, höchster Berg Mährens.', 'The highest mountain in Moravia; its name means great-grandfather.', 'Praděd'),
  t('Hukvaldy', 'castle', 'Burgruine und Ort in Mähren, Geburtsort von Leoš Janáček.', 'A castle ruin and village in Moravia, birthplace of composer Janáček.', 'Hukvaldy'),
  t('Fatra', 'mountain', 'Gebirge in der mittleren Slowakei.', 'A mountain range in central Slovakia.', 'Große Fatra'),
  t('Tatran', 'mountain', 'Bezieht sich auf die Tatra, das höchste Gebirge der Slowakei.', 'Refers to the Tatras, the highest mountains in Slovakia and Poland.', 'Tatra (Gebirge)'),
  t('Gerlach', 'mountain', 'Gerlsdorfer Spitze, mit 2654 Metern höchster Berg der Slowakei und Karpaten.', 'Gerlachovský štít, the highest peak of Slovakia and the Carpathians.', 'Gerlachovský štít'),
  t('Kriváň', 'mountain', 'Markanter Tatragipfel und slowakisches Nationalsymbol.', 'A distinctive Tatra peak and a national symbol of Slovakia.', 'Kriváň'),
  t('Šariš', 'region', 'Historische Region in der Ostslowakei um Prešov.', 'A historic region in eastern Slovakia around Prešov.', 'Šariš'),
  t('Zemplín', 'region', 'Historische Region in der östlichen Slowakei.', 'A historic region in the far east of Slovakia.', 'Zemplín'),
  t('Dargov', 'mountain', 'Pass in der Ostslowakei, 1944/45 Schauplatz schwerer Kämpfe.', 'A mountain pass in eastern Slovakia, scene of heavy fighting in World War II.', undefined, { wikiEn: 'Dargov Pass' }),
  t('Zipser', 'region', 'Die Zips, historische Landschaft unterhalb der Hohen Tatra.', 'Spiš, a historic region below the High Tatra mountains.', 'Zips', { also: ['Spiš'] }),
  // Polen: Personen
  t('Chopin', 'person', 'Frédéric Chopin, polnischer Komponist und Pianist.', 'Frédéric Chopin, the Polish composer and pianist.', 'Frédéric Chopin'),
  t('Jan Kiepura', 'person', 'Polnischer Tenor und Filmstar der 1930er-Jahre.', 'A Polish opera singer and film star of the 1930s.', 'Jan Kiepura', { also: ['Kiepura'] }),
  t('Jozef Bem', 'person', 'Polnischer General, der 1848/49 auch für die ungarische Revolution kämpfte.', 'A Polish general who also fought for Hungary in the revolution of 1848–49.', 'Józef Bem', { also: ['Józef Bem', 'Bem József'] }),
  t('Sobieski', 'person', 'König Johann III. Sobieski, führte 1683 das Entsatzheer vor Wien.', 'King John III Sobieski of Poland, who helped break the 1683 siege of Vienna.', 'Johann III. Sobieski'),
  t('Kopernik', 'person', 'Nikolaus Kopernikus, Astronom: Die Erde kreist um die Sonne.', 'Copernicus, the astronomer who showed that Earth circles the Sun.', 'Nikolaus Kopernikus'),
  t('Mickiewicz', 'person', 'Adam Mickiewicz, Nationaldichter Polens.', 'Adam Mickiewicz, the national poet of Poland.', 'Adam Mickiewicz'),
  t('Słowacki', 'person', 'Juliusz Słowacki, Dichter der polnischen Romantik.', 'Juliusz Słowacki, a Polish Romantic poet.', 'Juliusz Słowacki'),
  t('Krasiński', 'person', 'Zygmunt Krasiński, Dichter der polnischen Romantik.', 'Zygmunt Krasiński, a Polish Romantic poet.', 'Zygmunt Krasiński'),
  t('Sienkiewicz', 'person', 'Henryk Sienkiewicz, Autor von „Quo Vadis“, Nobelpreis 1905.', 'Henryk Sienkiewicz wrote Quo Vadis and won the 1905 Nobel Prize.', 'Henryk Sienkiewicz'),
  t('Bolesław Prus', 'person', 'Polnischer Schriftsteller des Realismus („Die Puppe“).', 'A Polish novelist, author of The Doll.', 'Bolesław Prus', { also: ['Prus'] }),
  t('Żeromski', 'person', 'Stefan Żeromski, polnischer Schriftsteller.', 'Stefan Żeromski, a Polish novelist.', 'Stefan Żeromski'),
  t('Reymont', 'person', 'Władysław Reymont, Autor von „Die Bauern“, Nobelpreis 1924.', 'Władysław Reymont wrote The Peasants and won the 1924 Nobel Prize.', 'Władysław Reymont'),
  t('Orzeszkowa', 'person', 'Eliza Orzeszkowa, polnische Schriftstellerin.', 'Eliza Orzeszkowa, a Polish woman novelist of the 19th century.', 'Eliza Orzeszkowa'),
  t('Konopnicka', 'person', 'Maria Konopnicka, Dichterin und Kinderbuchautorin.', 'Maria Konopnicka, a Polish poet and children\'s author.', 'Maria Konopnicka'),
  t('Nałkowska', 'person', 'Zofia Nałkowska, polnische Schriftstellerin.', 'Zofia Nałkowska, a Polish woman writer of the 20th century.', 'Zofia Nałkowska'),
  t('Dąbrowska', 'person', 'Maria Dąbrowska, Autorin von „Nächte und Tage“.', 'Maria Dąbrowska, author of the novel Nights and Days.', 'Maria Dąbrowska'),
  t('Kraszewski', 'person', 'Józef Ignacy Kraszewski, sehr produktiver polnischer Romanautor.', 'Józef Ignacy Kraszewski, a hugely productive Polish novelist.', 'Józef Ignacy Kraszewski'),
  t('Fredro', 'person', 'Aleksander Fredro, polnischer Komödiendichter.', 'Aleksander Fredro, a Polish writer of stage comedies.', 'Aleksander Fredro'),
  t('Niemcewicz', 'person', 'Julian Ursyn Niemcewicz, Dichter und Politiker der Aufklärung.', 'Julian Ursyn Niemcewicz, a Polish writer and statesman around 1800.', 'Julian Ursyn Niemcewicz'),
  t('Kochanowski', 'person', 'Jan Kochanowski, größter polnischer Dichter der Renaissance.', 'Jan Kochanowski, the leading Polish poet of the Renaissance.', 'Jan Kochanowski'),
  t('Asnyk', 'person', 'Adam Asnyk, polnischer Dichter des 19. Jahrhunderts.', 'Adam Asnyk, a Polish poet of the 19th century.', 'Adam Asnyk'),
  t('Tuwim', 'person', 'Julian Tuwim, Dichter aus Łódź, bekannt für das Gedicht „Die Lokomotive“.', 'Julian Tuwim, a poet from Łódź loved for his children\'s poem The Locomotive.', 'Julian Tuwim'),
  t('Leśmian', 'person', 'Bolesław Leśmian, polnischer Lyriker.', 'Bolesław Leśmian, a Polish poet.', 'Bolesław Leśmian'),
  t('Gałczyński', 'person', 'Konstanty Ildefons Gałczyński, polnischer Dichter.', 'Konstanty Ildefons Gałczyński, a Polish poet known for his humor.', 'Konstanty Ildefons Gałczyński'),
  t('Baczyński', 'person', 'Krzysztof Kamil Baczyński, Dichter, fiel 1944 im Warschauer Aufstand.', 'A young poet killed in the 1944 Warsaw Uprising.', 'Krzysztof Kamil Baczyński'),
  t('Czechowicz', 'person', 'Józef Czechowicz, Dichter aus Lublin.', 'Józef Czechowicz, a poet from Lublin, Poland.', 'Józef Czechowicz'),
  t('Korczak', 'person', 'Janusz Korczak, Arzt und Pädagoge; ging 1942 mit seinen Waisenkindern in den Tod.', 'A doctor who stayed with his Jewish orphans until they were killed together in 1942.', 'Janusz Korczak'),
  t('Zamenhof', 'person', 'Ludwik Zamenhof aus Białystok erfand die Sprache Esperanto.', 'L. L. Zamenhof of Białystok created the language Esperanto.', 'Ludwik Lejzer Zamenhof'),
  t('Banach', 'person', 'Stefan Banach, bedeutender Mathematiker aus Lwiw.', 'Stefan Banach, a great Polish mathematician.', 'Stefan Banach'),
  t('Staszic', 'person', 'Stanisław Staszic, Gelehrter und Reformer der Aufklärung.', 'Stanisław Staszic, a scholar and reformer of the Enlightenment.', 'Stanisław Staszic'),
  t('Malinowski', 'person', 'Ernest Malinowski, Ingenieur der hohen Andenbahn in Peru.', 'Ernest Malinowski engineered a famous high railway across the Andes in Peru.', 'Ernest Malinowski'),
  t('Rejewski', 'person', 'Marian Rejewski knackte als Erster die Enigma-Verschlüsselung.', 'Marian Rejewski was the first to break the German Enigma code.', 'Marian Rejewski'),
  t('Karłowicz', 'person', 'Mieczysław Karłowicz, Komponist und Bergsteiger.', 'Mieczysław Karłowicz, a Polish composer and mountaineer.', 'Mieczysław Karłowicz'),
  t('Paderewski', 'person', 'Pianist und 1919 Ministerpräsident Polens.', 'A world-famous pianist who became prime minister of Poland in 1919.', 'Ignacy Jan Paderewski'),
  t('Matejko', 'person', 'Jan Matejko, Historienmaler aus Krakau.', 'Jan Matejko, a painter of grand historical scenes from Kraków.', 'Jan Matejko'),
  t('Wyspiański', 'person', 'Stanisław Wyspiański, Maler und Dramatiker aus Krakau.', 'Stanisław Wyspiański, a painter and playwright from Kraków.', 'Stanisław Wyspiański'),
  t('Witkacy', 'person', 'Spitzname von Stanisław Ignacy Witkiewicz, Maler und Autor.', 'Nickname of Stanisław Ignacy Witkiewicz, an avant-garde painter and writer.', 'Stanisław Ignacy Witkiewicz'),
  t('Norwid', 'person', 'Cyprian Norwid, polnischer Dichter.', 'Cyprian Norwid, a Polish poet of the 19th century.', 'Cyprian Norwid'),
  t('Heweliusz', 'person', 'Johannes Hevelius, Astronom aus Danzig.', 'Johannes Hevelius, an astronomer from Gdańsk who mapped the Moon.', 'Johannes Hevelius'),
  t('Skłodowska-Curie', 'person', 'Marie Curie, Physikerin und Chemikerin mit zwei Nobelpreisen.', 'Marie Curie, born in Warsaw, won two Nobel Prizes for work on radioactivity.', 'Marie Curie', { also: ['Curie-Skłodowska'] }),
  t('Kościuszko', 'person', 'Freiheitskämpfer in Polen und im Amerikanischen Unabhängigkeitskrieg.', 'A Polish hero who also fought for America in its War of Independence.', 'Tadeusz Kościuszko'),
  t('Pułaski', 'person', 'Kazimierz Pułaski, Offizier im Amerikanischen Unabhängigkeitskrieg.', 'Casimir Pulaski, a Polish cavalry leader who died fighting for American independence.', 'Kazimierz Pułaski'),
  t('Marszałek Piłsudski', 'person', 'Józef Piłsudski, Staatsmann und Wegbereiter der Unabhängigkeit 1918.', 'Marshal Piłsudski led Poland back to independence in 1918.', 'Józef Piłsudski', { also: ['Piłsudski'] }),
  t('Pilecki', 'person', 'Witold Pilecki ging freiwillig nach Auschwitz, um darüber zu berichten.', 'Witold Pilecki let himself be imprisoned in Auschwitz to report on it.', 'Witold Pilecki'),
  t('Inka', 'person', 'Deckname von Danuta Siedzikówna, junge Sanitäterin im Widerstand, 1946 hingerichtet.', 'Code name of Danuta Siedzik, a teenage resistance medic executed in 1946.', 'Danuta Siedzikówna'),
  t('Korfanty', 'person', 'Wojciech Korfanty, Politiker und Anführer in Oberschlesien.', 'Wojciech Korfanty, a political leader from Upper Silesia.', 'Wojciech Korfanty'),
  t('Daszyński', 'person', 'Ignacy Daszyński, Sozialdemokrat und Regierungschef 1918.', 'Ignacy Daszyński headed one of the first governments of independent Poland.', 'Ignacy Daszyński'),
  t('Witos', 'person', 'Wincenty Witos, Bauernpolitiker und dreimal Ministerpräsident.', 'Wincenty Witos, a farmers\' leader who was three times prime minister.', 'Wincenty Witos'),
  t('Starzyński', 'person', 'Stefan Starzyński, Stadtpräsident Warschaus während der Belagerung 1939.', 'The mayor who led Warsaw during the German siege of 1939.', 'Stefan Starzyński'),
  t('Kiliński', 'person', 'Jan Kiliński, Schuhmacher und Held des Aufstands von 1794.', 'A shoemaker who became a hero of the 1794 uprising in Warsaw.', 'Jan Kiliński'),
  t('Batory', 'person', 'Stephan Báthory, Fürst von Siebenbürgen und König von Polen.', 'Stephen Báthory, a Hungarian prince elected King of Poland in the 1500s.', 'Stephan Báthory'),
  t('Chrobry', 'person', 'Bolesław der Tapfere, 1025 erster gekrönter König Polens.', 'Bolesław the Brave, the first crowned king of Poland in 1025.', 'Bolesław I. (Polen)'),
  t('Lubomirski', 'person', 'Polnisches Magnatengeschlecht.', 'A powerful family of Polish princes.', 'Lubomirski'),
  t('Zamoyski', 'person', 'Jan Zamoyski, Kanzler und Gründer der Stadt Zamość.', 'Jan Zamoyski, a chancellor who founded the Renaissance town of Zamość.', 'Jan Zamoyski'),
  t('Skaryna', 'person', 'Francysk Skaryna, erster Buchdrucker in belarussischer Tradition.', 'Francysk Skaryna, a pioneer of printing in Belarus.', 'Francysk Skaryna'),
  // Polen: Landschaften, Natur, Figuren
  t('Krakus', 'myth', 'Sagenhafter Gründer der Stadt Krakau.', 'The legendary founder of the city of Kraków.', 'Krak'),
  t('Cracovia', 'city', 'Lateinischer Name für Krakau.', 'The Latin name of Kraków, the old royal city of Poland.', 'Krakau'),
  t('Lech', 'myth', 'Sagenhafter Stammvater der Polen.', 'The legendary forefather of the Polish people.', 'Lech, Čech und Rus'),
  t('Lajkonik', 'myth', 'Reiterfigur eines alten Krakauer Volksbrauchs.', 'A costumed hobby-horse rider from a centuries-old Kraków festival.', 'Lajkonik'),
  t('Kinga', 'person', 'Heilige Kinga, ungarische Prinzessin und Herzogin von Kleinpolen.', 'Saint Kinga, a Hungarian princess who married a Polish duke; patron of salt miners.', 'Kinga von Polen'),
  t('Telimena', 'work', 'Figur aus Mickiewiczs Epos „Pan Tadeusz“.', 'A character from the Polish national epic Pan Tadeusz.', 'Pan Tadeusz'),
  t('Zosia', 'work', 'Die junge Heldin aus Mickiewiczs „Pan Tadeusz“.', 'The young heroine of the Polish epic poem Pan Tadeusz.', 'Pan Tadeusz'),
  t('Oleńka', 'work', 'Heldin aus Sienkiewiczs Roman „Sintflut“.', 'The heroine of Sienkiewicz\'s historical novel The Deluge.', 'Sintflut (Sienkiewicz)'),
  t('Jagna', 'work', 'Hauptfigur in Reymonts Roman „Die Bauern“.', 'The main female character in Reymont\'s novel The Peasants.', 'Die Bauern (Reymont)'),
  t('Uszatek', 'work', 'Miś Uszatek, der schlappohrige Teddybär aus dem polnischen Kinderfernsehen.', 'Teddy Floppy-Ear, a much-loved bear from Polish children\'s television.', undefined, { wikiEn: 'Miś Uszatek' }),
  t('Tatry', 'mountain', 'Die Tatra, höchstes Gebirge Polens mit dem Ferienort Zakopane.', 'The Tatras, the highest mountains in Poland, near the resort of Zakopane.', 'Tatra (Gebirge)'),
  t('Karkonosze', 'mountain', 'Das Riesengebirge an der polnisch-tschechischen Grenze.', 'The Giant Mountains on the Polish-Czech border.', 'Riesengebirge'),
  t('Śnieżka', 'mountain', 'Die Schneekoppe, höchster Gipfel des Riesengebirges.', 'The highest peak of the Giant Mountains on the Polish-Czech border.', 'Schneekoppe'),
  t('Ślęża', 'mountain', 'Der Zobten, einzeln stehender Berg bei Breslau.', 'A lone, once-sacred mountain near Wrocław.', 'Ślęża'),
  t('Szpiglasowy Wierch', 'mountain', 'Gipfel in der Hohen Tatra.', 'A peak in the High Tatra mountains.', undefined, { wikiEn: 'Szpiglasowy Wierch' }),
  t('Beskidy', 'mountain', 'Die Beskiden, Gebirgszüge im Süden Polens.', 'The Beskids, mountain ranges in southern Poland.', 'Beskiden'),
  t('Bieszczady', 'mountain', 'Dünn besiedeltes Gebirge im Südosten Polens.', 'Wild, thinly populated mountains in the far southeast of Poland.', 'Bieszczady'),
  t('Karpaty', 'mountain', 'Die Karpaten, großer Gebirgsbogen Mitteleuropas.', 'The Carpathians, a great arc of mountains across Central Europe.', 'Karpaten'),
  t('Pieniny', 'mountain', 'Kleines Kalkgebirge mit dem Dunajec-Durchbruch.', 'Small limestone mountains known for rafting on the Dunajec river.', 'Pieninen'),
  t('Wisła', 'river', 'Die Weichsel, längster Fluss Polens.', 'The Vistula, the longest river in Poland.', 'Weichsel'),
  t('Warta', 'river', 'Die Warthe, Fluss durch Posen zur Oder.', 'A river flowing through Poznań to the Oder.', 'Warthe'),
  t('Narew', 'river', 'Fluss im Nordosten Polens, mündet in die Weichsel.', 'A river in northeastern Poland that joins the Vistula.', 'Narew'),
  t('Nida', 'river', 'Nebenfluss der Weichsel in Südpolen.', 'A tributary of the Vistula in southern Poland.', 'Nida (Weichsel)'),
  t('Brda', 'river', 'Die Brahe, fließt durch Bydgoszcz in die Weichsel.', 'A river popular with canoeists that flows through Bydgoszcz.', 'Brda (Fluss)'),
  t('Noteć', 'river', 'Die Netze, größter Nebenfluss der Warthe.', 'The largest tributary of the Warta river.', 'Noteć'),
  t('Wisłok', 'river', 'Fluss im Südosten Polens, fließt durch Rzeszów.', 'A river in southeastern Poland that flows through Rzeszów.', 'Wisłok'),
  t('Hańcza', 'lake', 'Tiefster See Polens, im äußersten Nordosten.', 'The deepest lake in Poland, in the far northeast.', 'Hańcza'),
  t('Wigry', 'lake', 'See und Nationalpark im Nordosten Polens.', 'A lake and national park in northeastern Poland.', 'Wigry'),
  t('Gopło', 'lake', 'See in Kujawien, mit den Anfängen Polens verbunden.', 'A lake linked to legends about the beginnings of Poland.', 'Gopło'),
  t('Gardno', 'lake', 'Strandsee an der pommerschen Ostseeküste.', 'A coastal lake by the Baltic Sea in northern Poland.', 'Jezioro Gardno'),
  t('Sarbsko', 'lake', 'Küstensee bei Łeba an der Ostsee.', 'A coastal lake near the Baltic resort of Łeba.', undefined, { wikiEn: 'Lake Sarbsko' }),
  t('Mazury', 'region', 'Masuren, die Seenlandschaft im Nordosten Polens.', 'Masuria, the lake district of northeastern Poland.', 'Masuren'),
  t('Warmia', 'region', 'Das Ermland, historische Region um Olsztyn.', 'Warmia, a historic region around the city of Olsztyn.', 'Ermland'),
  t('Podlasie', 'region', 'Podlachien, waldreiche Region im Osten Polens.', 'A green, forested region in eastern Poland.', 'Podlachien'),
  t('Roztocze', 'region', 'Hügellandschaft im Südosten Polens.', 'A gentle hill country in southeastern Poland.', 'Roztocze'),
  t('Małopolska', 'region', 'Kleinpolen, Region um Krakau.', 'Lesser Poland, the region around Kraków.', 'Kleinpolen'),
  t('Pomorze', 'region', 'Pommern, die Region an der Ostsee.', 'Pomerania, the region along the Baltic Sea.', 'Pommern'),
  t('Łużyce', 'region', 'Die Lausitz, Heimat der Sorben in Deutschland und Polen.', 'Lusatia, a region shared by Germany and Poland, home of the Sorbs.', 'Lausitz'),
  t('Kujawiak', 'people', 'Bewohner Kujawiens; auch ein polnischer Volkstanz.', 'A person from the Kuyavia region; also the name of a Polish folk dance.', 'Kujawien'),
  t('Kaszub', 'people', 'Ein Kaschube: Volksgruppe mit eigener Sprache nahe Danzig.', 'A Kashubian, from a people with their own language near Gdańsk.', 'Kaschuben'),
  t('Lubuszanin', 'people', 'Ein Einwohner des Lebuser Landes im Westen Polens.', 'A person from the Lubusz region in western Poland.', 'Lebuser Land'),
  t('Zielonogórzanin', 'people', 'Ein Einwohner der Stadt Zielona Góra (Grünberg).', 'A person from Zielona Góra, a city in western Poland.', 'Zielona Góra'),
  t('Podlasiak', 'people', 'Ein Einwohner der Region Podlachien.', 'A person from the Podlasie region in eastern Poland.', 'Podlachien'),
  t('Gedania', 'history', 'Lateinischer Name für Danzig.', 'The Latin name of the port city Gdańsk.', 'Danzig'),
  t('Varsovia', 'city', 'Lateinischer Name für Warschau.', 'The Latin name of Warsaw.', 'Warschau'),
  t('Kolberg', 'person', 'Oskar Kolberg, Sammler polnischer Volkslieder.', 'Oskar Kolberg spent his life collecting Polish folk songs.', 'Oskar Kolberg'),
  t('Posejdon', 'myth', 'Poseidon, griechischer Gott des Meeres.', 'Poseidon, the Greek god of the sea, a name for trains to the coast.', 'Poseidon'),
  t('Neptun', 'myth', 'Römischer Meeresgott; sein Brunnen ist ein Wahrzeichen Danzigs.', 'Roman god of the sea; his fountain is a landmark in Gdańsk.', 'Neptunbrunnen (Danzig)'),
  t('Kormoran', 'animal', 'Kormoran, ein fischfressender Wasservogel.', 'The cormorant, a fish-eating water bird.', 'Kormorane'),
  t('Żubr', 'animal', 'Der Wisent, Europas größtes Landsäugetier, lebt im Wald von Białowieża.', 'The European bison, the heaviest land animal in Europe, saved in Polish forests.', 'Wisent'),
  t('Bocian', 'animal', 'Der Storch, ein Symbol des ländlichen Polens.', 'The stork, a symbol of the Polish countryside.', 'Weißstorch'),
  t('Sandacz', 'animal', 'Der Zander, ein Süßwasserfisch.', 'The zander, a freshwater fish.', 'Zander (Art)'),
  t('Sielawa', 'animal', 'Die Kleine Maräne, ein Speisefisch der masurischen Seen.', 'The vendace, a small fish from the Masurian lakes.', 'Kleine Maräne'),
  t('Meduza', 'animal', 'Polnisch für Qualle.', 'Polish for jellyfish, a nod to the seaside.', 'Qualle'),
  t('Delfin', 'animal', 'Polnisch für Delfin, ein Gruß ans Meer.', 'Polish for dolphin, a nod to the seaside.', 'Delfine'),
  t('Fregata', 'other', 'Fregatte, ein Segelschiff; auch der Fregattvogel.', 'A frigate, a kind of sailing warship.', 'Fregatte'),
  t('Kuter', 'other', 'Kutter, ein kleines Fischerboot.', 'A cutter, a small fishing boat seen along the Baltic coast.', 'Kutter'),
  t('Chełmoński', 'person', 'Józef Chełmoński, Maler polnischer Landschaften.', 'Józef Chełmoński, a painter of Polish rural life.', 'Józef Chełmoński'),
  t('Wysocki', 'person', 'Piotr Wysocki, Offizier und Auslöser des Aufstands von 1830.', 'The young officer who started the Polish uprising of 1830.', 'Piotr Wysocki'),
  // Deutschland, Schweiz, Italien, Westeuropa
  t('Königssee', 'lake', 'Fjordartiger Bergsee bei Berchtesgaden.', 'A deep, fjord-like lake in the Bavarian Alps.', 'Königssee'),
  t('Chiemsee', 'lake', 'Größter See Bayerns mit Schloss Herrenchiemsee.', 'The largest lake in Bavaria, with a royal palace on an island.', 'Chiemsee'),
  t('Bodensee', 'lake', 'Großer See zwischen Deutschland, Österreich und der Schweiz.', 'Lake Constance, shared by Germany, Austria and Switzerland.', 'Bodensee'),
  t('Allgäu', 'region', 'Voralpenlandschaft in Bayern und Württemberg.', 'A green foothill region of the Alps in southern Germany.', 'Allgäu'),
  t('Karwendel', 'mountain', 'Kalkgebirge zwischen Tirol und Bayern.', 'A limestone mountain range between Innsbruck and Bavaria.', 'Karwendel'),
  t('Zugspitze', 'mountain', 'Mit 2962 Metern Deutschlands höchster Berg.', 'At 2,962 meters (9,718 feet) the highest mountain in Germany.', 'Zugspitze'),
  t('Watzmann', 'mountain', 'Markanter Berg bei Berchtesgaden.', 'A striking mountain near Berchtesgaden in Bavaria.', 'Watzmann'),
  t('Werdenfels', 'region', 'Landschaft um Garmisch-Partenkirchen.', 'The area around Garmisch-Partenkirchen in the Bavarian Alps.', 'Werdenfelser Land'),
  t('Nordfriesland', 'region', 'Region an der Nordseeküste in Schleswig-Holstein.', 'A region on the North Sea coast of Germany.', 'Kreis Nordfriesland'),
  t('Westerland', 'city', 'Hauptort der Nordseeinsel Sylt.', 'The main town on the German island of Sylt.', 'Westerland'),
  t('Rheingold', 'work', 'Nach dem Nibelungenschatz und Wagners Oper; berühmter Zug entlang des Rheins.', 'The legendary treasure of the Rhine, as in Wagner\'s opera; once a luxury train.', 'Das Rheingold'),
  t('Verbano', 'lake', 'Italienischer Name für den Lago Maggiore.', 'Another name for Lake Maggiore, between Italy and Switzerland.', 'Lago Maggiore'),
  t('Lemano', 'lake', 'Italienischer Name für den Genfersee.', 'The Italian name for Lake Geneva.', 'Genfersee'),
  t('Ticino', 'river', 'Fluss und Schweizer Kanton Tessin.', 'A river that gives its name to the Italian-speaking canton of Switzerland.', 'Kanton Tessin'),
  t('Cisalpino', 'other', '„Diesseits der Alpen“ (von Rom aus); Name für Züge zwischen der Schweiz und Italien.', 'Latin for "this side of the Alps"; used for trains between Switzerland and Italy.', 'Cisalpino'),
  t('San Marco', 'person', 'Der Evangelist Markus, Schutzpatron Venedigs.', 'Saint Mark, patron of Venice, where Saint Mark\'s Square bears his name.', 'Markus (Evangelist)'),
  t('Monteverdi', 'person', 'Claudio Monteverdi, italienischer Komponist und früher Opernmeister.', 'Claudio Monteverdi, an Italian composer and early master of opera.', 'Claudio Monteverdi'),
  t('Leonardo da Vinci', 'person', 'Universalgenie der Renaissance.', 'The Renaissance genius who painted the Mona Lisa.', 'Leonardo da Vinci'),
  t('Raffaello', 'person', 'Raffael, Maler der Renaissance.', 'Raphael, one of the great painters of the Italian Renaissance.', 'Raffael'),
  t('Canaletto', 'person', 'Venezianischer Maler berühmter Stadtansichten.', 'A painter from Venice famous for his detailed city views.', 'Giovanni Antonio Canal'),
  t('Gottardo', 'mountain', 'Der Gotthard, zentraler Alpenpass der Schweiz.', 'The Gotthard, the key Alpine pass in Switzerland.', 'Gotthardpass', { also: ['Gotthard'] }),
  t('Vauban', 'person', 'Festungsbaumeister Ludwigs XIV.', 'A military engineer who built forts all over France for Louis XIV.', 'Sébastien Le Prestre de Vauban'),
  t('Iris', 'myth', 'Griechische Götterbotin und Regenbogen.', 'The Greek goddess of the rainbow and messenger of the gods.', 'Iris (Mythologie)'),
  t('Mont Blanc', 'mountain', 'Höchster Berg der Alpen.', 'The highest mountain in the Alps.', 'Mont Blanc'),
  // Südosteuropa
  t('Opatija', 'city', 'Traditionsreicher Badeort an der Kvarner Bucht.', 'A classic seaside resort in Croatia, popular since Austrian imperial times.', 'Opatija'),
  t('Marjan', 'mountain', 'Bewaldeter Hausberg von Split.', 'A wooded hill park overlooking the city of Split, Croatia.', 'Marjan'),
  t('Lisinski', 'person', 'Vatroslav Lisinski, Komponist der ersten kroatischen Oper.', 'Vatroslav Lisinski composed the first Croatian opera.', 'Vatroslav Lisinski'),
  t('Nikola Tesla', 'person', 'Erfinder und Elektrotechniker, Wegbereiter des Wechselstroms.', 'The inventor whose work on alternating current powers the modern world.', 'Nikola Tesla', { also: ['Tesla'] }),
  t('Avala', 'mountain', 'Berg mit Fernsehturm südlich von Belgrad.', 'A hill with a tall TV tower just south of Belgrade, Serbia.', 'Avala'),
  t('Istria', 'region', 'Istrien, die große Halbinsel an der nördlichen Adria.', 'Istria, a large peninsula on the northern Adriatic Sea.', 'Istrien'),
  t('Adriatic Express', 'other', 'Saisonzug an die Adria.', 'A seasonal train to the Adriatic Sea.', 'Adriatisches Meer'),
  // Skandinavien
  t('Lapponia', 'region', 'Lappland, die Region im hohen Norden.', 'Lapland, the far north of Finland and its neighbors.', 'Lappland'),
  t('Aurora Borealis', 'other', 'Das Polarlicht, im hohen Norden zu sehen.', 'The northern lights, which can be seen in the far north.', 'Polarlicht'),
  t('Santa Claus Express', 'myth', 'Nachtzug nach Rovaniemi, das sich als Heimat des Weihnachtsmanns versteht.', 'Night train toward Rovaniemi, which calls itself the hometown of Santa Claus.', 'Rovaniemi')
]

/**
 * Lower case, no accents, every run of punctuation or spaces becomes one space.
 * ł, ø, đ and friends do not decompose with NFD and are mapped by hand.
 */
function fold(s: string): string {
  const map: Record<string, string> = { ł: 'l', ø: 'o', đ: 'd', ß: 'ss', æ: 'ae', œ: 'oe' }
  return s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[łøđßæœ]/g, (c) => map[c] ?? c)
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

const KEYS: { key: string; entry: TrainName }[] = TRAIN_NAMES.flatMap((entry) =>
  [...new Set([entry.name, ...(entry.also ?? [])].map(fold))].map((key) => ({ key: ` ${key} `, entry }))
).sort((a, b) => b.key.length - a.key.length)

/** Finds a name regardless of case and accents. "TISZA - SZAMOS" may contain two names: returns all that match, in order. */
export function trainNames(title: string): TrainName[] {
  let rest = ` ${fold(title)} `
  const hits: { at: number; entry: TrainName }[] = []
  // Longest first, and blank out what matched, so a short name is not found again inside a long one.
  for (const { key, entry } of KEYS) {
    const at = rest.indexOf(key)
    if (at < 0) continue
    rest = rest.slice(0, at + 1) + '#'.repeat(key.length - 2) + rest.slice(at + key.length - 1)
    if (!hits.some((h) => h.entry === entry)) hits.push({ at, entry })
  }
  return hits.sort((a, b) => a.at - b.at).map((h) => h.entry)
}

/**
 * Names by train number for Austria, where the timetable data does not carry them. Key: category + number, e.g. "IC 690".
 * Only entries found in an opened source. The ÖBB timetable documents that were opened list numbers without names,
 * so this stays short.
 */
export const NAME_BY_NUMBER: Record<string, string> = {
  // https://en.wikipedia.org/wiki/Transalpin (current numbers, linked to the 2026 timetable)
  'EC 163': 'Transalpin',
  'EC 164': 'Transalpin',
  // https://www.mavcsoport.hu/en/node/209959 (timetable change of December 2026, i.e. timetable 2027)
  'EC 140': 'Hortobágy',
  'EC 346': 'Dacia',
  'EC 347': 'Dacia'
}
