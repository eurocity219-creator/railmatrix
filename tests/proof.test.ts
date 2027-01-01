import { describe, expect, it } from 'vitest'
import { brief, other } from '../server/photo.ts'
import { bare, lacking, namesLength } from '../server/proof.ts'
import { KM_OPEN, MARK_OK, NO_SOURCE, PLACE_OK, SPOT, YEAR_OPEN } from '../shared/checked.ts'
import { ALL_MARKS, distance, LANDMARKS, passing, sideOf } from '../shared/landmarks.ts'
import { PLACES } from '../shared/places.ts'

describe('Textprüfung', () => {
  const text = bare("Der '''Sitterviadukt''' ist mit {{nnbsp}}99&nbsp;m die höchste [[Eisenbahnbrücke|Bahnbrücke]] der [[Schweiz]]. Länge 366 m, eröffnet 1910, drei Bögen.")
  it('findet, was im Artikel steht, auch in anderer Endung', () => {
    expect(lacking('Mit 99 m die höchste Bahnbrücke der Schweiz.', text)).toEqual([])
    expect(lacking('Hat 3 Bögen.', text)).toEqual([])
  })
  it('meldet falsche Zahlen, fremde Namen und Superlative', () => {
    expect(lacking('Mit 98 m die längste Brücke bei Bern.', text)).toEqual(expect.arrayContaining(['98', 'längste', 'Bern']))
  })
  it('zerlegt zusammengesetzte Wörter, aber nur in belegte Teile', () => {
    const dom = bare('Die Kathedrale aus Backstein steht in der Altstadt.')
    expect(lacking('Du siehst die Backsteinkathedrale.', dom)).toEqual([])
    expect(lacking('Du siehst die Marmorkathedrale.', dom)).toEqual(['Marmorkathedrale'])
  })
  it('verwechselt keine Teilzahl', () => {
    expect(lacking('Es sind 36 m.', text)).toEqual(['36'])
  })
  it('vergleicht Längen in Metern und Kilometern', () => {
    expect(namesLength(bare('Länge: 57.104 m'), 57.1)).toBe(true)
    expect(namesLength(bare('34,6 km lang'), 34.6)).toBe(true)
    expect(namesLength(bare('34,6 km lang'), 30)).toBe(false)
  })
})

describe('Nur Belegtes in der App', () => {
  it('zeigt keinen Satz und keine Zahl, die der Artikel nicht hergibt', () => {
    expect(LANDMARKS.some((m) => m.id === 'moerdijk')).toBe(false)
    for (const m of LANDMARKS) {
      expect(Boolean(m.note), m.id).toBe(MARK_OK.has(m.id))
      if (YEAR_OPEN.has(m.id)) expect(m.year, m.id).toBeUndefined()
      if (KM_OPEN.has(m.id)) expect(m.kmOpen, m.id).toBe(true)
    }
  })
  it('kennt nur Kennungen, die es gibt', () => {
    const marks = new Set(ALL_MARKS.map((m) => m.id)), places = new Set(PLACES.map((p) => p.id))
    expect([...MARK_OK, ...KM_OPEN, ...YEAR_OPEN, ...NO_SOURCE, ...Object.keys(SPOT)].filter((x) => !marks.has(x))).toEqual([])
    expect([...PLACE_OK].filter((x) => !places.has(x))).toEqual([])
  })
})

describe('Links oder rechts', () => {
  const east: [number, number][] = [[14, 46.64], [14.1, 46.64], [14.2, 46.64], [14.3, 46.64]]
  const run = (p: [number, number][]) => p.reduce<number[]>((r, x, i) => (i ? [...r, r[i - 1] + distance(p[i - 1], x)] : [0]), [])
  it('dreht sich mit der Fahrtrichtung um', () => {
    const back = [...east].reverse()
    expect(sideOf(east, run(east), 11, [14.145, 46.62])).toBe('right')
    expect(sideOf(back, run(back), run(back)[3] - 11, [14.145, 46.62])).toBe('left')
  })
  it('schweigt, wenn das Ziel voraus oder direkt am Gleis liegt', () => {
    expect(sideOf(east, run(east), 11, [14.6, 46.645])).toBeUndefined()
    expect(sideOf(east, run(east), run(east)[1], [14.1, 46.6405])).toBeUndefined()
  })
  it('sagt am Wörthersee von Klagenfurt nach Villach links, zurück rechts', () => {
    // Nordufer: Der See liegt südlich der Strecke
    const way: [number, number][] = [[14.313, 46.616], [14.25, 46.628], [14.19, 46.632], [14.146, 46.638], [14.09, 46.63], [14.043, 46.618]]
    const side = (p: [number, number][]) => passing(p).find((h) => h.mark.id === 'woerthersee')?.side
    expect(side(way)).toBe('left')
    expect(side([...way].reverse())).toBe('right')
  })
})

describe('Anfang des Artikels', () => {
  it('lässt Lautschrift und alte Namen nach dem Titel weg, sonst keine Klammer', () => {
    expect(brief('Lille ([lil] , niederländisch [rɛɪsəl], deutsch veraltet Ryssel) ist eine Großstadt (Präfektur) in Frankreich.')).toBe('Lille ist eine Großstadt (Präfektur) in Frankreich.')
    expect(brief('Das Stift Melk, offiziell Abtei Melk (lateinisch Abbatia SS. (sic) Petri), ist eine Abtei der Benediktiner.')).toBe('Das Stift Melk, offiziell Abtei Melk, ist eine Abtei der Benediktiner.')
  })
})

describe('Foto aus dem Artikel', () => {
  const info = (x = {}) => [{ thumburl: 'https://upload.wikimedia.org/a.jpg', mime: 'image/jpeg', width: 2000, extmetadata: { LicenseShortName: { value: 'CC BY-SA 4.0' } }, ...x }]
  it('nimmt ein Foto mit dem Namen, keine Karte und nichts Fremdes', () => {
    expect(other('Stift Melk', [{ title: 'Datei:Karte Melk.jpg', imageinfo: info() }, { title: 'Datei:Papst.jpg', imageinfo: info() }])).toBeNull()
    expect(other('Stift Melk', [{ title: 'Datei:Papst.jpg', imageinfo: info() }, { title: 'Datei:Melk Abbey.jpg', imageinfo: info({ thumburl: 'https://upload.wikimedia.org/melk.jpg' }) }])?.image).toBe('https://upload.wikimedia.org/melk.jpg')
  })
})
