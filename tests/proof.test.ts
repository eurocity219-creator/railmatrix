import { describe, expect, it } from 'vitest'
import { bare, lacking, namesLength } from '../server/proof.ts'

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
