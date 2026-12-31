import { describe, expect, it } from 'vitest'
import de from '../src/lang/de.ts'
import { guess, TONGUES } from '../src/lang/list.ts'

const files = import.meta.glob<{ default: Record<string, string> }>('../src/lang/*.ts', { eager: true })
const holes = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join()
describe('Sprachen', () => {
  for (const { code, name } of TONGUES) {
    const x = files[`../src/lang/${code}.ts`]?.default
    it(`${name}: alle Texte, alle Platzhalter`, () => {
      expect(x, code).toBeDefined()
      const keys = Object.keys(de)
      expect(keys.filter((k) => !x[k])).toEqual([])
      expect(Object.keys(x).filter((k) => !(k in de))).toEqual([])
      expect(keys.filter((k) => holes(x[k]) !== holes((de as Record<string, string>)[k])).map((k) => `${k}: ${x[k]}`)).toEqual([])
    })
  }
  it('erkennt die Sprache des Geräts', () => {
    expect(guess(['hu-HU', 'en'])).toBe('hu')
    expect(guess(['nn-NO'])).toBe('nb')
    expect(guess(['ja-JP'])).toBe('en')
    expect(guess(['ja-JP', 'pt-BR'])).toBe('pt')
  })
})
