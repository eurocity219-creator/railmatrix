import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { ALL_MARKS } from '../shared/landmarks.ts'

type Line = [number, number][]
const file = JSON.parse(readFileSync(new URL('../public/geo/rail.json', import.meta.url), 'utf8')) as Record<'0' | '1' | '2' | '3', number[][]> & { t: { id: string; name: string; km: number; l: number[] }[] }
const open = (a: number[], grid = 1000): Line => {
  let x = 0
  let y = 0
  return Array.from({ length: a.length / 2 }, (_, i) => [(x += a[i * 2]) / grid, (y += a[i * 2 + 1]) / grid])
}
const km = (a: [number, number], b: [number, number]) => Math.hypot((a[0] - b[0]) * Math.cos(((a[1] + b[1]) / 2) * (Math.PI / 180)), a[1] - b[1]) * 111.2
const long = (l: Line) => l.slice(1).reduce((n, p, i) => n + km(l[i], p), 0)
/** Punkte alle 500 Meter */
const dots = (l: Line) => l.slice(1).flatMap((b, i) => { const a = l[i]; const n = Math.max(1, Math.ceil(km(a, b) / 0.5)); return Array.from({ length: n }, (_, k): [number, number] => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]) })
const net = (['0', '1', '2', '3'] as const).flatMap((k) => file[k].map((a) => open(a))).flatMap(dots)

describe('Kartennetz', () => {
  it('der Koralmtunnel ist so lang wie in Wirklichkeit und liegt zwischen seinen Portalen', () => {
    const t = file.t.find((x) => x.id === 'koralm')!
    const l = open(t.l, 10_000)
    expect(long(l)).toBeGreaterThan(31.5)
    expect(long(l)).toBeLessThan(34)
    const m = ALL_MARKS.find((x) => x.id === 'koralm')!
    expect(Math.min(km(l[0], m.a), km(l[0], m.b!))).toBeLessThan(1)
  })
  it('jeder Tunnel passt zu seiner bekannten Länge', () => {
    for (const t of file.t) {
      const m = ALL_MARKS.find((x) => x.id === t.id)
      if (m?.km) expect(Math.abs(long(open(t.l, 10_000)) - m.km) / m.km, t.name).toBeLessThan(0.16)
    }
  })
  it('Neubaustrecken, die im alten Netz fehlten, sind da', () => {
    const must: [string, number, number][] = [['Koralmbahn bei Weststeiermark', 15.297, 46.814], ['Koralmbahn bei St. Paul', 14.856, 46.721], ['Koralmbahn bei Kühnsdorf', 14.63, 46.62], ['Köln–Rhein/Main', 7.62, 50.525], ['LGV Est', 4.8, 49.016], ['Direttissima', 11.36, 44.247], ['Madrid–Barcelona', -2.25, 41.174], ['Tullnerfeld', 15.995, 48.29]]
    for (const [name, x, y] of must) expect(net.reduce((d, p) => Math.min(d, km(p, [x, y])), 99), name).toBeLessThan(2.5)
  })
})
