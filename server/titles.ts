/** Zugnamen aus den Fahrplandaten: Ungarn schreibt "EC SZAMOS" in die Linie, Polen "101 Moravia (Px60)" in die Zugnummer. */
import { NAME_BY_NUMBER } from '../shared/trainnames.ts'

const KIND = /^(ICE|IC|EC|ECE|EN|NJ|RJX?|EIC|EIP|TLK|SC|SUPERCITY|RX|EX|R|IR|IRE|D|ER|REX|INTERCITY|EUROCITY|EURONIGHT|GYORSVONAT|EXPRESSZ?|TANEXPRESSZ?|TGV|INOUI)\b\.?\s*/i
const NOT_A_NAME = /^(inter-?city|euro-?city|euro-?night|railjet.*|express(z)?|regional|regio|express intercity.*|twoje linie.*|pendolino|premium|személy.*|gyors.*|sebes.*|zónáz.*|supercity|nightjet|ex|expres|rychl.*|spěšn.*|osobn.*|zug|bahn|rail|train|s-?bahn|elővárosi.*|nemzetközi.*|vonat.*|tram-?train)$/i
const caps = (s: string) => (/\p{Ll}/u.test(s) ? s : s.toLocaleLowerCase('hu').replace(/\s*\/\s*/g, ' / ').replace(/(^|[\s-])(\p{L})/gu, (_, a: string, b: string) => a + b.toLocaleUpperCase('hu')).replace(/\b(Von|Di|Der|De|Und|I|Z|Nad)\b/g, (w) => w.toLowerCase()))

export function trainTitle(x: { routeLongName?: string; tripShortName?: string; displayName?: string; tripId?: string }): string | undefined {
  const feed = x.tripId?.match(/^\d{8}_\d\d:\d\d_([a-z]{2})-/)?.[1]
  let raw: string | undefined
  if (feed === 'hu') raw = x.routeLongName
  // "101 Moravia (Px60)", "IC 61124/5 Krasiński (P84)"
  else raw = (x.tripShortName ?? '').match(/^(?:\p{Lu}{1,4}\s)?\d{1,6}(?:\/\d+)?\s+(\p{L}[\p{L}\s.'’-]{2,40}?)(?:\s*\(.*)?$/u)?.[1] ?? (feed === 'cz' || feed === 'sk' || feed === 'pl' ? (x.displayName ?? '').match(/^\p{L}{1,4}\s\d{1,6}(?:\/\d+)?\s+(\p{L}[\p{L}\s.'’-]{2,40}?)(?:\s*\(.*)?$/u)?.[1] : undefined)
  const name = raw?.replace(KIND, '').replace(/\s+/g, ' ').replace(/^["„]|["“]$/g, '').trim()
  if (name && name.length > 2 && !/\d/.test(name) && !NOT_A_NAME.test(name)) return caps(name)
  const no = (x.tripShortName ?? x.displayName ?? '').match(/^(\p{Lu}{2,3}) (\d{1,5})$/u)
  return no ? NAME_BY_NUMBER[`${no[1]} ${no[2]}`] : undefined
}
