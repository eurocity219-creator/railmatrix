/**
 * Was sagen die Bahnen zum Teilen einer Fahrt auf mehrere Tickets?
 * Nur Länder mit nachgelesener Quelle haben eine Aussage. Alle anderen gelten als ungeprüft.
 */
export type Verdict = 'yes' | 'no' | 'unknown'
export interface Rule { verdict: Verdict; short: string; text: string; source?: { name: string; url: string }; checked?: string }

export const RULES: Record<string, Rule> = {
  HU: {
    verdict: 'no', short: 'Im durchgehenden Zug verboten',
    text: 'Wer in einem grenzüberschreitenden Zug sitzt, braucht für die ganze Fahrt ein internationales Ticket. Ein ungarisches Inlandsticket gilt auf dem ungarischen Abschnitt nicht, auch nicht für ein Teilstück. Im Zug kostet das den internationalen Fahrpreis plus Zuschlag.',
    source: { name: 'MÁV, Vasúti Üzletszabályzat, gültig ab 1. Juli 2026', url: 'https://www.mavcsoport.hu/sites/default/files/upload/page/vasuti_uzletszabalyzat_2026._07._01.pdf' }, checked: '31.12.2026',
  },
  GB: {
    verdict: 'yes', short: 'Ausdrücklich erlaubt',
    text: 'Mehrere Tickets für eine Fahrt sind in den Beförderungsbedingungen vorgesehen. Der Zug muss am Teilungsbahnhof halten, aussteigen musst du nicht.',
    source: { name: 'National Rail, Split Train Tickets', url: 'https://www.nationalrail.co.uk/tickets-railcards-and-offers/buying-a-ticket/split-train-tickets/' }, checked: '31.12.2026',
  },
  AT: {
    verdict: 'yes', short: 'Vorgesehen, aber getrennte Verträge',
    text: 'Die ÖBB regeln den Fall selbst: Teilst du eine geplante Fahrt in Abschnitte, ist jedes Ticket ein eigener Vertrag. Einen Anspruch auf den Anschluss gibt es dann nicht.',
    source: { name: 'ÖBB, Handbuch für Reisen ins Ausland, A.1.4.1.1.9', url: 'https://www.oebb.at/static/tarife/de/handbuch_fuer_reisen_mit_den_oebb_ins_ausland/index.html' }, checked: '31.12.2026',
  },
  DE: {
    verdict: 'unknown', short: 'Kein Verbot gefunden, getrennte Verträge',
    text: 'In den Beförderungsbedingungen der DB steht je Fahrkarte ein eigener Vertrag. Ein Verbot haben wir im gelesenen Teil nicht gefunden. Verpasst du wegen des einen Tickets das andere, hast du keinen Anspruch.',
    source: { name: 'DB, Beförderungsbedingungen, Stand 1. Oktober 2026, 1.3.4', url: 'https://assets.static-bahn.de/dam/jcr:14f7b692-e309-429c-915e-d172cf5ed11a/Bef%C3%B6rderungsbedingungen%20der%20DB%20AG%20-%20Stand%2001.10.2026.e5cf3eddb2d78598b0746754f41a3d03.pdf' }, checked: '31.12.2026',
  },
}
export const ruleFor = (country?: string): Rule =>
  (country && RULES[country]) || { verdict: 'unknown', short: 'Regeln nicht geprüft', text: 'Für dieses Land haben wir die Bedingungen noch nicht nachgelesen. Frag vor dem Kauf bei der Bahn nach, ob zwei Tickets im selben Zug gelten.' }

export interface Shop { name: string; url: string }
export const SHOPS: Record<string, Shop[]> = {
  AT: [{ name: 'ÖBB', url: 'https://shop.oebbtickets.at/' }, { name: 'WESTbahn', url: 'https://westbahn.at/' }], HU: [{ name: 'MÁV', url: 'https://jegy.mav.hu/' }], DE: [{ name: 'DB', url: 'https://www.bahn.de/' }],
  CH: [{ name: 'SBB', url: 'https://www.sbb.ch/' }], CZ: [{ name: 'ČD', url: 'https://www.cd.cz/' }, { name: 'RegioJet', url: 'https://regiojet.com/' }], SK: [{ name: 'ZSSK', url: 'https://www.zssk.sk/' }],
  PL: [{ name: 'PKP Intercity', url: 'https://www.intercity.pl/' }], IT: [{ name: 'Trenitalia', url: 'https://www.trenitalia.com/' }, { name: 'Italo', url: 'https://www.italotreno.com/' }], FR: [{ name: 'SNCF Connect', url: 'https://www.sncf-connect.com/' }],
  NL: [{ name: 'NS', url: 'https://www.ns.nl/' }], BE: [{ name: 'SNCB', url: 'https://www.belgiantrain.be/' }], LU: [{ name: 'CFL', url: 'https://www.cfl.lu/' }], ES: [{ name: 'Renfe', url: 'https://www.renfe.com/' }], PT: [{ name: 'CP', url: 'https://www.cp.pt/' }],
  SI: [{ name: 'SŽ', url: 'https://potniski.sz.si/' }], HR: [{ name: 'HŽPP', url: 'https://www.hzpp.hr/' }], RO: [{ name: 'CFR', url: 'https://www.cfrcalatori.ro/' }], DK: [{ name: 'DSB', url: 'https://www.dsb.dk/' }], SE: [{ name: 'SJ', url: 'https://www.sj.se/' }],
  NO: [{ name: 'Vy', url: 'https://www.vy.no/' }], FI: [{ name: 'VR', url: 'https://www.vr.fi/' }], GB: [{ name: 'National Rail', url: 'https://www.nationalrail.co.uk/' }], IE: [{ name: 'Irish Rail', url: 'https://www.irishrail.ie/' }],
}
