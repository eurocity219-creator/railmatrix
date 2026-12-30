/**
 * Demonetz: echte Bahnhöfe und plausible Fahrzeiten, aber erfundene Züge, Zugnummern und Verspätungen.
 * Dient zum Ausprobieren ohne Netz und für die automatischen Tests. Wird in der App immer als Demo beschriftet.
 */
export type DemoStation = [name: string, lat: number, lon: number, country: string, area: string]

export const STATIONS: Record<string, DemoStation> = {
  WIE: ['Wien Hbf', 48.1851, 16.3778, 'AT', 'Wien'], MEI: ['Wien Meidling', 48.1744, 16.3336, 'AT', 'Wien'], WWB: ['Wien Westbahnhof', 48.1966, 16.3378, 'AT', 'Wien'],
  WMI: ['Wien Mitte', 48.2064, 16.3849, 'AT', 'Wien'], PRA: ['Wien Praterstern', 48.2185, 16.3921, 'AT', 'Wien'], FLO: ['Wien Floridsdorf', 48.2567, 16.4003, 'AT', 'Wien'],
  VIE: ['Flughafen Wien', 48.1208, 16.5628, 'AT', 'Schwechat'], WNS: ['Wiener Neustadt Hbf', 47.8117, 16.2341, 'AT', 'Niederösterreich'],
  STP: ['St. Pölten Hbf', 48.2083, 15.6242, 'AT', 'Niederösterreich'], LIN: ['Linz Hbf', 48.2903, 14.2914, 'AT', 'Oberösterreich'], WEL: ['Wels Hbf', 48.1657, 14.0272, 'AT', 'Oberösterreich'],
  ATT: ['Attnang-Puchheim', 48.0115, 13.7205, 'AT', 'Oberösterreich'], SBG: ['Salzburg Hbf', 47.8130, 13.0457, 'AT', 'Salzburg'], KUF: ['Kufstein', 47.5838, 12.1660, 'AT', 'Tirol'],
  WOE: ['Wörgl Hbf', 47.4910, 12.0604, 'AT', 'Tirol'], IBK: ['Innsbruck Hbf', 47.2632, 11.4010, 'AT', 'Tirol'], LAN: ['Landeck-Zams', 47.1466, 10.5782, 'AT', 'Tirol'],
  BLU: ['Bludenz', 47.1534, 9.8166, 'AT', 'Vorarlberg'], FKB: ['Feldkirch', 47.2407, 9.6045, 'AT', 'Vorarlberg'], BRE: ['Bregenz', 47.5027, 9.7393, 'AT', 'Vorarlberg'],
  GRZ: ['Graz Hbf', 47.0727, 15.4168, 'AT', 'Steiermark'], BMU: ['Bruck an der Mur', 47.4133, 15.2797, 'AT', 'Steiermark'], KLU: ['Klagenfurt Hbf', 46.6157, 14.3131, 'AT', 'Kärnten'],
  VIL: ['Villach Hbf', 46.6186, 13.8484, 'AT', 'Kärnten'], LEO: ['Leoben Hbf', 47.3866, 15.0897, 'AT', 'Steiermark'],
  BUC: ['Buchs SG', 47.1686, 9.4786, 'CH', 'St. Gallen'], SAR: ['Sargans', 47.0448, 9.4460, 'CH', 'St. Gallen'], ZRH: ['Zürich HB', 47.3782, 8.5402, 'CH', 'Zürich'],
  BRN: ['Bern', 46.9490, 7.4391, 'CH', 'Bern'], BSL: ['Basel SBB', 47.5476, 7.5896, 'CH', 'Basel-Stadt'], GVA: ['Genève', 46.2104, 6.1424, 'CH', 'Genève'], LAU: ['Lausanne', 46.5168, 6.6291, 'CH', 'Vaud'],
  LUZ: ['Luzern', 47.0502, 8.3102, 'CH', 'Luzern'], LUG: ['Lugano', 46.0055, 8.9469, 'CH', 'Ticino'], ARG: ['Arth-Goldau', 47.0488, 8.5490, 'CH', 'Schwyz'],
  MUC: ['München Hbf', 48.1402, 11.5600, 'DE', 'München'], MOS: ['München Ost', 48.1273, 11.6045, 'DE', 'München'], ROS: ['Rosenheim', 47.8501, 12.1194, 'DE', 'Bayern'],
  AUG: ['Augsburg Hbf', 48.3654, 10.8856, 'DE', 'Bayern'], ULM: ['Ulm Hbf', 48.3994, 9.9829, 'DE', 'Baden-Württemberg'], STG: ['Stuttgart Hbf', 48.7840, 9.1816, 'DE', 'Baden-Württemberg'],
  MAN: ['Mannheim Hbf', 49.4794, 8.4689, 'DE', 'Baden-Württemberg'], FRA: ['Frankfurt (Main) Hbf', 50.1070, 8.6638, 'DE', 'Hessen'], FFM: ['Frankfurt Flughafen Fernbf', 50.0531, 8.5702, 'DE', 'Hessen'],
  NUE: ['Nürnberg Hbf', 49.4456, 11.0826, 'DE', 'Bayern'], REG: ['Regensburg Hbf', 49.0118, 12.0995, 'DE', 'Bayern'], PAS: ['Passau Hbf', 48.5738, 13.4508, 'DE', 'Bayern'],
  WUE: ['Würzburg Hbf', 49.8018, 9.9358, 'DE', 'Bayern'], ERF: ['Erfurt Hbf', 50.9725, 11.0378, 'DE', 'Thüringen'], HAL: ['Halle (Saale) Hbf', 51.4775, 11.9871, 'DE', 'Sachsen-Anhalt'],
  LEI: ['Leipzig Hbf', 51.3454, 12.3821, 'DE', 'Sachsen'], DRE: ['Dresden Hbf', 51.0404, 13.7320, 'DE', 'Sachsen'], BER: ['Berlin Hbf', 52.5251, 13.3694, 'DE', 'Berlin'], BSK: ['Berlin Südkreuz', 52.4754, 13.3654, 'DE', 'Berlin'],
  HAN: ['Hannover Hbf', 52.3768, 9.7417, 'DE', 'Niedersachsen'], HAM: ['Hamburg Hbf', 53.5528, 10.0067, 'DE', 'Hamburg'], KOE: ['Köln Hbf', 50.9430, 6.9589, 'DE', 'Nordrhein-Westfalen'],
  DUS: ['Düsseldorf Hbf', 51.2199, 6.7943, 'DE', 'Nordrhein-Westfalen'], ESS: ['Essen Hbf', 51.4514, 7.0136, 'DE', 'Nordrhein-Westfalen'], AAC: ['Aachen Hbf', 50.7678, 6.0915, 'DE', 'Nordrhein-Westfalen'],
  KAR: ['Karlsruhe Hbf', 48.9936, 8.4019, 'DE', 'Baden-Württemberg'], FRB: ['Freiburg (Breisgau) Hbf', 47.9977, 7.8415, 'DE', 'Baden-Württemberg'],
  PRG: ['Praha hl.n.', 50.0830, 14.4354, 'CZ', 'Praha'], BRQ: ['Brno hl.n.', 49.1906, 16.6128, 'CZ', 'Jihomoravský kraj'], BRV: ['Břeclav', 48.7530, 16.8925, 'CZ', 'Jihomoravský kraj'], PAR: ['Pardubice hl.n.', 50.0320, 15.7560, 'CZ', 'Pardubice'],
  OST: ['Ostrava hl.n.', 49.8516, 18.2680, 'CZ', 'Ostrava'], BTS: ['Bratislava hl.st.', 48.1588, 17.1067, 'SK', 'Bratislava'], BUD: ['Budapest-Keleti', 47.5002, 19.0839, 'HU', 'Budapest'], GYO: ['Győr', 47.6822, 17.6351, 'HU', 'Győr'],
  HEG: ['Hegyeshalom', 47.8810, 17.1560, 'HU', 'Győr-Moson-Sopron'], WAW: ['Warszawa Centralna', 52.2288, 21.0032, 'PL', 'Warszawa'], KTW: ['Katowice', 50.2575, 19.0170, 'PL', 'Śląskie'], KRA: ['Kraków Główny', 50.0677, 19.9478, 'PL', 'Kraków'], POZ: ['Poznań Główny', 52.4019, 16.9115, 'PL', 'Poznań'],
  LJU: ['Ljubljana', 46.0580, 14.5118, 'SI', 'Ljubljana'], ZAG: ['Zagreb Glavni kolodvor', 45.8046, 15.9788, 'HR', 'Zagreb'],
  VEN: ['Venezia Santa Lucia', 45.4410, 12.3210, 'IT', 'Venezia'], VEM: ['Venezia Mestre', 45.4826, 12.2317, 'IT', 'Venezia'], UDI: ['Udine', 46.0561, 13.2422, 'IT', 'Friuli'], VER: ['Verona Porta Nuova', 45.4290, 10.9825, 'IT', 'Verona'], BZO: ['Bozen/Bolzano', 46.4966, 11.3582, 'IT', 'Südtirol'],
  MIL: ['Milano Centrale', 45.4862, 9.2044, 'IT', 'Milano'], BOL: ['Bologna Centrale', 44.5060, 11.3428, 'IT', 'Bologna'], FIR: ['Firenze S. M. Novella', 43.7766, 11.2478, 'IT', 'Firenze'], ROM: ['Roma Termini', 41.9009, 12.5021, 'IT', 'Roma'], NAP: ['Napoli Centrale', 40.8528, 14.2727, 'IT', 'Napoli'], TOR: ['Torino Porta Susa', 45.0724, 7.6650, 'IT', 'Torino'],
  PLY: ['Paris Gare de Lyon', 48.8443, 2.3735, 'FR', 'Paris'], PNO: ['Paris Nord', 48.8809, 2.3553, 'FR', 'Paris'], PES: ['Paris Est', 48.8767, 2.3592, 'FR', 'Paris'], LYO: ['Lyon Part-Dieu', 45.7606, 4.8596, 'FR', 'Lyon'], MRS: ['Marseille Saint-Charles', 43.3027, 5.3805, 'FR', 'Marseille'],
  STR: ['Strasbourg', 48.5851, 7.7342, 'FR', 'Strasbourg'], DIJ: ['Dijon Ville', 47.3234, 5.0273, 'FR', 'Dijon'], LIL: ['Lille Europe', 50.6392, 3.0757, 'FR', 'Lille'], BOR: ['Bordeaux Saint-Jean', 44.8257, -0.5561, 'FR', 'Bordeaux'], PMO: ['Paris Montparnasse', 48.8408, 2.3200, 'FR', 'Paris'],
  BXL: ['Bruxelles-Midi', 50.8357, 4.3363, 'BE', 'Bruxelles'], LGG: ['Liège-Guillemins', 50.6245, 5.5666, 'BE', 'Liège'], ANT: ['Antwerpen-Centraal', 51.2172, 4.4211, 'BE', 'Antwerpen'],
  RTD: ['Rotterdam Centraal', 51.9249, 4.4689, 'NL', 'Rotterdam'], SPL: ['Schiphol Airport', 52.3094, 4.7620, 'NL', 'Haarlemmermeer'], AMS: ['Amsterdam Centraal', 52.3791, 4.9003, 'NL', 'Amsterdam'], UTR: ['Utrecht Centraal', 52.0894, 5.1101, 'NL', 'Utrecht'], ARN: ['Arnhem Centraal', 51.9849, 5.8995, 'NL', 'Arnhem'],
  LON: ['London St Pancras', 51.5320, -0.1260, 'GB', 'London'], MAD: ['Madrid Puerta de Atocha', 40.4066, -3.6892, 'ES', 'Madrid'], ZAZ: ['Zaragoza-Delicias', 41.6586, -0.9111, 'ES', 'Zaragoza'], BCN: ['Barcelona Sants', 41.3790, 2.1400, 'ES', 'Barcelona'],
  CPH: ['København H', 55.6727, 12.5646, 'DK', 'København'], MMO: ['Malmö C', 55.6093, 13.0007, 'SE', 'Malmö'], LNK: ['Linköping C', 58.4166, 15.6240, 'SE', 'Linköping'], STO: ['Stockholm C', 59.3301, 18.0581, 'SE', 'Stockholm'], ODE: ['Odense', 55.4017, 10.3866, 'DK', 'Odense'],
  OSL: ['Oslo S', 59.9111, 10.7528, 'NO', 'Oslo'], FIN: ['Finse', 60.6020, 7.5040, 'NO', 'Vestland'], BGO: ['Bergen', 60.3904, 5.3330, 'NO', 'Bergen'],
  HEL: ['Helsinki', 60.1719, 24.9414, 'FI', 'Helsinki'], TPE: ['Tampere', 61.4986, 23.7730, 'FI', 'Tampere'], OUL: ['Oulu', 65.0118, 25.4840, 'FI', 'Oulu'],
}

export type DemoLine = {
  cat: string; num: number; mode: string; op: string; color?: string
  /** Minuten nach Mitternacht (UTC) */
  first: number; last: number; every: number
  /** Halt, Fahrzeit seit dem letzten Halt, Aufenthalt */
  stops: [string, number, number][]
  line?: string
  /** Versatz der Gegenrichtung */
  back?: number
}
const route = (s: string): [string, number, number][] =>
  s.trim().split(/\s+/).map((p) => {
    const [k, run = '0', dwell = '2'] = p.split(':')
    return [k, +run, +dwell]
  })
const OEBB = 'ÖBB Personenverkehr'
const DB = 'DB Fernverkehr'
const L = (cat: string, num: number, mode: string, op: string, first: number, last: number, every: number, stops: string, more: Partial<DemoLine> = {}): DemoLine =>
  ({ cat, num, mode, op, first, last, every, stops: route(stops), ...more })
const HS = 'HIGHSPEED_RAIL'
const LD = 'LONG_DISTANCE'
const RF = 'REGIONAL_FAST_RAIL'

export const LINES: DemoLine[] = [
  L('RJX', 60, HS, OEBB, 330, 1290, 60, 'BUD GYO:78 HEG:27 WIE:42:10 MEI:6:1 STP:23 LIN:46 WEL:14 SBG:54:4 MUC:91', { back: 17 }),
  L('RJX', 160, HS, OEBB, 300, 1230, 60, 'VIE WIE:16:6 MEI:6:1 STP:23 LIN:46 SBG:65:4 KUF:72:1 WOE:9 IBK:34:5 LAN:45 BLU:58 FKB:13 BUC:17:4 SAR:12 ZRH:57', { back: 23 }),
  L('WB', 900, LD, 'WESTbahn', 315, 1260, 30, 'WWB STP:40 LIN:48 WEL:12 ATT:13 SBG:45:3 ROS:55 MOS:29:1 MUC:9', { color: '3B7DD8', back: 11 }),
  L('ICE', 20, HS, DB, 310, 1150, 120, 'WIE MEI:6:1 STP:23 LIN:46:3 WEL:14 PAS:60:4 REG:62 NUE:54:4 WUE:54 FRA:70:5 FFM:12', { back: 41 }),
  L('RJ', 70, LD, OEBB, 300, 1200, 120, 'GRZ BMU:36 WNS:78 MEI:24 WIE:7:9 BRV:52:3 BRQ:31:3 PAR:96 PRG:58', { back: 31 }),
  L('RJ', 230, LD, OEBB, 325, 1110, 120, 'WIE MEI:6:1 WNS:25 BMU:79 LEO:11 KLU:104 VIL:24:6 UDI:80 VEM:92 VEN:10', { back: 53 }),
  L('EC', 270, LD, 'České dráhy', 290, 1080, 120, 'BUD BTS:148:6 BRV:55:3 BRQ:31:3 PAR:96 PRG:58:12 DRE:134:3 BER:114', { back: 47 }),
  L('NJ', 466, 'NIGHT_RAIL', OEBB, 1220, 1220, 1440, 'WIE MEI:6:1 STP:26 LIN:52:3 SBG:75:10 IBK:125:8 FKB:140:5 BUC:22:12 SAR:15 ZRH:80', { back: 5 }),
  L('NJ', 490, 'NIGHT_RAIL', OEBB, 1150, 1150, 1440, 'WIE MEI:6:1 STP:26 LIN:52:20 PAS:75:10 NUE:135:30 HAN:270:10 HAM:95', { back: 35 }),
  L('NJ', 40, 'NIGHT_RAIL', OEBB, 1105, 1105, 1440, 'MUC SBG:110:40 VIL:180:15 UDI:115:5 VEM:100:4 VEN:12', { back: 65 }),
  L('EC', 80, LD, DB, 395, 1100, 120, 'MUC ROS:38 KUF:20:4 WOE:9 IBK:35:6 BZO:122:4 VER:92:5 VEM:60 VEN:11', { back: 29 }),
  L('ICE', 500, HS, DB, 290, 1190, 60, 'MUC NUE:63:3 ERF:71:2 HAL:33 BSK:67:2 BER:6', { back: 25 }),
  L('ICE', 590, HS, DB, 300, 1180, 60, 'MUC AUG:30 ULM:42 STG:55:5 MAN:38:4 FRA:38:6 HAN:138:4 HAM:76', { back: 13 }),
  L('ICE', 100, HS, DB, 280, 1180, 60, 'BSL FRB:36 KAR:61:3 MAN:24:4 FFM:31:3 KOE:56:5 DUS:23 ESS:26', { back: 33 }),
  L('ICE', 700, HS, DB, 270, 1200, 60, 'HAM HAN:77:3 WUE:122:3 NUE:53:4 MUC:67', { back: 19 }),
  L('ICE', 1600, HS, DB, 300, 1200, 60, 'BER HAM:104', { back: 9 }),
  L('ICE', 120, HS, DB, 330, 1110, 120, 'FRA FFM:12:3 KOE:55:5 DUS:22 ARN:62 UTR:35 AMS:27', { back: 37 }),
  L('EC', 150, LD, 'SBB', 350, 1130, 120, 'FRA MAN:39 KAR:24 FRB:61 BSL:46:12 LUZ:62:4 ARG:28 LUG:86 MIL:73', { back: 51 }),
  L('IC', 700, LD, 'SBB', 290, 1320, 30, 'ZRH BRN:56:4 LAU:66:4 GVA:36', { back: 7 }),
  L('IC', 560, LD, 'SBB', 300, 1320, 30, 'BSL ZRH:53:4 SAR:56', { back: 21 }),
  L('EC', 310, LD, 'SBB', 330, 1170, 60, 'ZRH ARG:35 LUG:82 MIL:75', { back: 14 }),
  L('TGV', 9200, HS, 'SNCF Voyageurs', 340, 1080, 120, 'ZRH BSL:53:10 DIJ:85:3 PLY:98', { back: 26 }),
  L('TGV', 9570, HS, 'SNCF Voyageurs', 330, 1090, 120, 'STG KAR:35:3 STR:40:4 PES:106', { back: 44 }),
  L('TGV', 6600, HS, 'SNCF Voyageurs', 300, 1200, 60, 'PLY LYO:117:5 MRS:103', { back: 16 }),
  L('TGV', 8500, HS, 'SNCF Voyageurs', 320, 1190, 60, 'PMO BOR:125', { back: 22 }),
  L('EST', 9300, HS, 'Eurostar', 320, 1130, 60, 'PNO BXL:82:6 ANT:42 RTD:32 SPL:26 AMS:15', { back: 28 }),
  L('EST', 9400, HS, 'Eurostar', 340, 1100, 120, 'PNO BXL:82:6 LGG:42 AAC:23 KOE:38 DUS:23', { back: 49 }),
  L('EST', 9100, HS, 'Eurostar', 350, 1150, 60, 'LON LIL:82:3 BXL:35', { back: 34 }),
  L('FR', 9500, HS, 'Trenitalia', 300, 1230, 30, 'TOR MIL:55:10 BOL:62:3 FIR:37:9 ROM:91:12 NAP:70', { back: 8 }),
  L('FR', 9400, HS, 'Trenitalia', 330, 1160, 60, 'VEN VEM:10 BOL:78:3 FIR:37:8 ROM:93', { back: 24 }),
  L('AVE', 3080, HS, 'Renfe', 300, 1200, 60, 'MAD ZAZ:77 BCN:88', { back: 12 }),
  L('EC', 40, LD, 'PKP Intercity', 320, 1080, 120, 'BER POZ:165:4 WAW:155', { back: 55 }),
  L('EIP', 3500, HS, 'PKP Intercity', 300, 1140, 120, 'WAW KRA:138', { back: 18 }),
  L('EC', 100, LD, 'PKP Intercity', 340, 1000, 240, 'WIE BRV:52:3 OST:120:4 KTW:75:4 WAW:158', { back: 57 }),
  L('EC', 150, LD, 'Slovenske železnice', 360, 960, 240, 'WIE WNS:31 BMU:79 GRZ:36:4 LJU:220', { back: 59 }),
  L('EC', 390, LD, 'DSB', 330, 1080, 120, 'HAM ODE:195 CPH:86', { back: 42 }),
  L('X2', 520, HS, 'SJ', 300, 1080, 60, 'CPH MMO:38:4 LNK:160 STO:102', { back: 27 }),
  L('RT', 600, LD, 'Vy', 340, 1290, 240, 'OSL FIN:255 BGO:145', { back: 39 }),
  L('IC', 20, LD, 'VR', 290, 1200, 60, 'HEL TPE:97:5 OUL:260', { back: 15 }),
  L('REX', 1500, RF, OEBB, 270, 1320, 30, 'WMI WIE:8:2 MEI:6:1 WNS:33', { line: 'REX 9', back: 4 }),
  L('REX', 5900, RF, OEBB, 280, 1300, 60, 'SBG ATT:58 WEL:26 LIN:18', { back: 6 }),
  L('REX', 5300, RF, OEBB, 290, 1290, 60, 'IBK WOE:44 KUF:12', { back: 10 }),
  L('REX', 5700, RF, OEBB, 295, 1290, 30, 'BLU FKB:16 BRE:36', { back: 3 }),
  L('REX', 1700, RF, OEBB, 285, 1290, 60, 'STP MEI:42 WIE:7', { back: 20 }),
  L('RE', 4080, RF, 'DB Regio Bayern', 290, 1300, 60, 'MUC MOS:9 ROS:39 KUF:26', { line: 'RE 5', back: 30 }),
  L('RE', 4000, RF, 'DB Regio Bayern', 280, 1300, 60, 'MUC AUG:42 ULM:62', { line: 'RE 9', back: 32 }),
  L('S', 29700, 'SUBURBAN', OEBB, 250, 1420, 15, 'FLO PRA:6:1 WMI:3:1 WIE:7:1 MEI:5:1', { line: 'S1', color: '1E88C7', back: 2 }),
  L('S', 28700, 'SUBURBAN', OEBB, 260, 1420, 30, 'WMI VIE:25', { line: 'S7', color: '1E88C7', back: 5 }),
]

/** Fußweg oder U-Bahn zwischen Bahnhöfen derselben Stadt, in Minuten */
export const LINKS: [string, string, number, number][] = [
  ['PNO', 'PES', 9, 500], ['PLY', 'PES', 32, 4600], ['PLY', 'PNO', 34, 5000], ['PMO', 'PLY', 36, 4300], ['PMO', 'PNO', 38, 5400], ['PMO', 'PES', 38, 5300],
  ['WIE', 'WWB', 28, 3900], ['MEI', 'WWB', 18, 2600],
]
