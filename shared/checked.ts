/**
 * Erzeugt von scripts/checked.ts, nicht von Hand ändern.
 * Belegt heißt: Alle Namen, Zahlen und Superlative unseres Satzes stehen im Wikipedia-Artikel dazu. Alles andere zeigt die App nicht.
 */
export const CHECKED_ON = '2027-01-01'
const set = (s: string) => new Set(s.split(' '))
/** Orte, deren Satz belegt ist */
export const PLACE_OK = set('wien salzburg innsbruck graz linz hallstatt melk krems duernstein badgastein zellamsee semmering steyr gmunden feldkirch bregenz dornbirn bludenz stanton kitzbuehel ' +
  'kufstein schwaz seefeld lienz villach klagenfurt velden leoben admont badaussee wienerneustadt baden stpoelten eisenstadt retz berlin hamburg muenchen koeln dresden ' +
  'leipzig nuernberg frankfurt stuttgart heidelberg freiburg bamberg regensburg passau augsburg ulm wuerzburg rothenburg fuessen garmisch mittenwald berchtesgaden prien ' +
  'lindau konstanz ueberlingen triberg badenbaden tuebingen trier cochem bacharach boppard koblenz mainz aachen muenster wuppertal essen bremen luebeck lueneburg schwerin ' +
  'stralsund binz westerland warnemuende weimar erfurt eisenach quedlinburg goslar goerlitz potsdam zuerich bern luzern interlaken lauterbrunnen grindelwald zermatt brig ' +
  'spiez thun montreux vevey lausanne genf fribourg gruyeres basel stgallen schaffhausen chur stmoritz bellinzona locarno lugano venezia verona padova vicenza trieste ' +
  'bolzano merano trento rovereto desenzano peschiera varenna como stresa milano bergamo brescia mantova torino vernazza bologna modena parma ravenna ferrara firenze pisa ' +
  'siena arezzo perugia assisi roma napoli pompei sorrento caserta lecce monopoli palermo taormina siracusa paris lille rouen bayeux saintmalo vannes blois chartres reims ' +
  'epernay metz nancy strasbourg colmar dijon beaune besancon annecy chambery chamonix grenoble lyon avignon nimes arles montpellier sete beziers perpignan collioure ' +
  'carcassonne bordeaux arcachon biarritz marseille cassis nice menton bruxelles gent brugge antwerpen leuven mechelen namur liege tournai spa amsterdam rotterdam utrecht ' +
  'haarlem leiden delft gouda dordrecht maastricht nijmegen zaanseschans vlissingen alkmaar luxembourg clervaux vianden london canterbury brighton oxford cambridge ely bath ' +
  'bristol salisbury winchester stives stratford york durham newcastle berwick edinburgh glasgow stirling fortwilliam windermere liverpool cardiff dublin kilkenny cork cobh ' +
  'galway killarney madrid barcelona girona figueres tarragona montserrat zaragoza valencia alicante toledo segovia avila salamanca caceres merida cordoba sevilla granada ' +
  'ronda malaga cadiz burgos leon sansebastian bilbao santiago lisboa sintra cascais porto coimbra braga guimaraes evora pinhao faro lagos kobenhavn roskilde helsingor ' +
  'odense aarhus skagen stockholm uppsala goteborg lund abisko are oslo bergen flam finse voss andalsnes trondheim stavanger bodo helsinki turku hameenlinna rovaniemi ' +
  'tallinn tartu narva riga sigulda vilnius kaunas warszawa krakow wieliczka wroclaw gdansk sopot torun zakopane lodz szklarska praha kutnahora karlstejn plzen karlovyvary ' +
  'marianske ceskykrumlov tabor brno olomouc mikulov liberec decin bratislava trencin strbske spis kosice banska budapest szentendre vac gyor eger pecs balatonfured ' +
  'keszthely szeged ljubljana bled ptuj celje postojna zagreb split rijeka pula varazdin zadar osijek sarajevo mostar konjic beograd novisad subotica bucuresti brasov ' +
  'sighisoara sibiu timisoara oradea constanta sofia plovdiv velikotarnovo varna burgas athina thessaloniki diakofto litochoro istanbul edirne lviv')
/** Wahrzeichen, deren Satz belegt ist */
export const MARK_OK = set('gotthard-basis ceneri-basis loetschberg gotthard vereina furka-basis arlberg tauern koralm brenner-basis wienerwald eurotunnel mont-cenis apennin guadarrama blix ' +
  'hallandsas semmeringbahn albula arlbergbahn tauernbahn rhein schwarzwald cinque polar gesaeuse landwasser brusio sitter goeltzsch hohenzollern hindenburg rendsburg ' +
  'storebaelt garabit solkan hohenwerfen tratzberg schneebergbahn chillon bietschtal wiesen langwies jungfraubahn bellinzona grandfey enzviadukt fehmarnsund loreley ' +
  'marksburg muengsten zugspitzbahn ravenna rudelsburg brockenbahn ruegendamm schiefeebene miramare taormina esterel despenaperros atocha ponte25 royalalbert britannia conwy ' +
  'barmouth boyne culemborg dinant namur limfjord lyduvenai tczew wroclaw karlstejn negrelli wochein neretva sargan petrovaradin vouraikos sirkeci')
/** Länge und Baujahr, die der Artikel nicht bestätigt */
export const KM_OPEN = set('vereina guadarrama hallandsas semmeringbahn tauernbahn')
export const YEAR_OPEN = set('finse wachau venedig malarijeka kalterinne solis chaumont negrelli')
/** Wahrzeichen ganz ohne Artikel: kein Beleg, also keine Anzeige */
export const NO_SOURCE = set('moerdijk')
/** [lon, lat] laut Artikel. Bei Brücken ersetzt das unseren Punkt, bei Aussichten zeigt es links oder rechts. */
export const SPOT: Record<string, [number, number]> = {
  hindenburg: [8.55, 54.8844], oeresund: [12.8233, 55.5769], trisanna: [10.492, 47.1163], venedig: [12.2996, 45.453], malarijeka: [19.3875, 42.5525], melk: [15.3312, 48.2284],
  hohensalzburg: [13.0473, 47.795], woerthersee: [14.1528, 46.625], kalterinne: [15.8055, 47.6573], hohenwerfen: [13.1882, 47.4827], traunsee: [13.8, 47.8667],
  kufstein: [12.1688, 47.5807], tratzberg: [11.7431, 47.3847], neusiedlersee: [16.7486, 47.8178], hochosterwitz: [14.4524, 46.7559], goettweig: [15.6123, 48.3666],
  grimming: [14.0169, 47.5206], bregenz: [9.3667, 47.6333], schlossberg: [15.4372, 47.0767], rheinfall: [8.615, 47.678], thunersee: [7.7156, 46.69], bietschtal: [7.814, 46.3231],
  wiesen: [9.7128, 46.6944], matterhorn: [7.6586, 45.9764], morteratsch: [9.9275, 46.3929], walensee: [9.2147, 47.1219], grandson: [6.6461, 46.8089], aarburg: [7.9009, 47.3216],
  grandfey: [7.1678, 46.8264], fehmarnsund: [11.1117, 54.4], pfalzgrafenstein: [7.7656, 50.0832], starnbergersee: [11.3167, 47.9167], wartburg: [10.3064, 50.9661],
  marburg: [8.767, 50.8102], rudelsburg: [11.7069, 51.1089], cochem: [7.1669, 50.1422], ruegendamm: [13.1111, 54.3082], banz: [11.0007, 50.1329], gardasee: [10.6605, 45.6316],
  borromeo: [8.5306, 45.9033], comersee: [9.265, 46.0075], vesuv: [14.4256, 40.8214], trasimeno: [12.1075, 43.1394], assisi: [12.6054, 43.0747], sacra: [7.3436, 45.0981],
  pisa: [10.3963, 43.723], chaumont: [5.1214, 48.1108], bages: [3.0019, 43.0917], carcassonne: [2.3638, 43.2064], cize: [5.4509, 46.2157], bourget: [5.8667, 45.7333],
  montblanc: [6.8643, 45.8325], avignon: [4.8075, 43.9508], tarascon: [4.655, 43.8066], montserrat: [1.8309, 41.597], almourol: [-8.385, 39.4619], durham: [-1.5763, 54.7742],
  stmichael: [-5.478, 50.1169], culemborg: [5.2133, 51.9606], namur: [4.8586, 50.4581], clerf: [6.0299, 50.0544], roskilde: [12.0803, 55.6427], arsta: [18.0439, 59.3092],
  tornetrask: [19.2789, 68.3183], lapporten: [18.9768, 68.2682], vaettern: [14.4703, 58.3042], are: [13.0931, 63.4308], trollveggen: [7.75, 62.465], mjosa: [11, 60.6667],
  haeme: [24.4597, 61.0033], tallinn: [24.7384, 59.4357], daugava: [24.1063, 56.9421], marienburg: [19.028, 54.04], giewont: [19.9331, 49.251], stadion: [21.0457, 52.2395],
  decin: [14.2105, 50.7798], strecno: [18.8628, 49.1769], trencin: [18.0447, 48.8942], rozsutec: [19.0986, 49.2319], tatra: [20.1311, 49.1672], balaton: [17.5628, 46.7823],
  badacsony: [17.4958, 46.8035], bled: [14.0947, 46.3644], petrovaradin: [19.8833, 45.2528], skadar: [19.3228, 42.1664], peles: [25.5427, 45.3599], saligny: [28.017, 44.3404],
  tarnovo: [25.6528, 43.0833], olymp: [22.3585, 40.0862],
}
