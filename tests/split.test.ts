import { describe, expect, it } from 'vitest'
import type { Call, Journey, TripLeg } from '../shared/types.ts'
import { planQuery, readPlan } from '../split/src/link.ts'
import { gaps, offerFor, tipFor } from '../split/src/passes.ts'
import { inland, promising, split, stopsOf, worst } from '../split/src/plan.ts'

const t = (min: number) => new Date(Date.parse('2027-01-14T07:00:00Z') + min * 60_000).toISOString()
const call = (name: string, country: string, min: number): Call => ({ id: name, name, lat: 0, lon: 0, country, arr: { plan: t(min), basis: 'plan' }, dep: { plan: t(min + 1), basis: 'plan' } })
const ride = (id: string, ...calls: Call[]): TripLeg => ({ type: 'trip', tripId: id, line: { name: id, category: 'RJX', mode: 'highspeed' }, calls, live: false, cancelled: false, notices: [] })
const trip = (...legs: TripLeg[]): Journey => ({ id: 'x', dep: { plan: t(0), basis: 'plan' }, arr: { plan: t(160), basis: 'plan' }, minutes: 160, transfers: legs.length - 1, legs })

describe('Tickets teilen', () => {
  const direct = trip(ride('RJX 63', call('Wien Hbf', 'AT', 0), call('Hegyeshalom', 'HU', 40), call('Győr', 'HU', 70), call('Budapest-Keleti', 'HU', 160)))
  it('warnt vor dem ungarischen Inlandsticket im durchgehenden Zug', () => {
    const cut = stopsOf(direct).find((s) => s.call.name === 'Hegyeshalom')!
    expect(cut.border).toBe(true)
    const tickets = split(direct, [cut.key])
    expect(tickets.map((x) => [x.from.name, x.to.name, x.seated])).toEqual([['Wien Hbf', 'Hegyeshalom', false], ['Hegyeshalom', 'Budapest-Keleti', true]])
    expect(worst(tickets)).toBe('no')
    expect(tickets[1].verdicts[0]).toMatchObject({ country: 'HU', rule: { verdict: 'no' } })
  })
  it('nimmt den ersten echten Halt nach der Grenze, wenn der Zug am Grenzbahnhof nur aus Betriebsgründen steht', () => {
    const rjx = trip(ride('RJX 269', call('Wien Hbf', 'AT', 0), { ...call('Hegyeshalom', 'HU', 40), noBoard: true, noAlight: true }, call('Mosonmagyaróvár', 'HU', 52), call('Győr', 'HU', 70), { ...call('Budapest-Keleti', 'HU', 160), noBoard: true }))
    expect(stopsOf(rjx).map((s) => s.call.name)).toEqual(['Mosonmagyaróvár', 'Győr'])
    expect(promising(stopsOf(rjx)).map((s) => s.call.name)).toEqual(['Mosonmagyaróvár'])
    expect(worst(split(rjx, ['0.2']))).toBe('no')
  })
  it('hält einen an der Grenze abgeschnittenen internationalen Zug nie für einen Inlandszug', () => {
    const run = (name: string, category: string, mode: TripLeg['line']['mode'], ...calls: Call[]) => ({ line: { name, category, mode }, calls })
    const from = (a: string) => [call(a, 'HU', 0), call('Budapest-Keleti', 'HU', 90)]
    const gates = ['Hegyeshalom']
    expect(inland(run('RJX 61', 'RJX', 'highspeed', ...from('Hegyeshalom')), gates)).toBe(false)
    expect(inland(run('xpress 61', 'xpress', 'longdistance', ...from('Győr')), gates)).toBe(false)
    expect(inland(run('EC 147', 'EC', 'longdistance', ...from('Hegyeshalom')), gates)).toBe(false)
    expect(inland(run('IC 937', 'IC', 'longdistance', ...from('Hegyeshalom')), gates)).toBeUndefined()
    expect(inland(run('IC 937', 'IC', 'longdistance', ...from('Sopron')), gates)).toBe(true)
    expect(inland(run('SZ 9425', 'SZ', 'regional', ...from('Hegyeshalom')), gates)).toBe(true)
    expect(inland(run('REX', 'REX', 'regional', call('Bruck', 'AT', 0), call('Hegyeshalom', 'HU', 30)), gates)).toBe(false)
    expect(inland(run('SZ 1', 'SZ', 'regional', { ...call('Győr', 'HU', 0), country: undefined }, call('Komárom', 'HU', 30)), gates)).toBeUndefined()
  })
  it('hat nichts gegen ein Ticket je Zug, wenn man wirklich umsteigt', () => {
    const j = trip(ride('REX', call('Wien Hbf', 'AT', 0), call('Hegyeshalom', 'HU', 50)), ride('IC 937', call('Hegyeshalom', 'HU', 60), call('Budapest-Keleti', 'HU', 170)))
    const tickets = split(j, stopsOf(j).filter((s) => s.change).map((s) => s.key))
    expect(tickets).toHaveLength(2)
    expect(tickets[1].seated).toBe(false)
    expect(worst(tickets)).toBe('free')
  })
  it('erlaubt das Teilen in Großbritannien und lässt ein ganzes Ticket ganz', () => {
    const uk = trip(ride('Avanti', call('London Euston', 'GB', 0), call('Milton Keynes Central', 'GB', 30), call('Manchester Piccadilly', 'GB', 130)))
    expect(worst(split(uk, ['0.1']))).toBe('yes')
    expect(split(uk, [])).toHaveLength(1)
  })
})

describe('Karten, die man schon hat', () => {
  const calls = [call('Wien Hbf', 'AT', 0), call('Hegyeshalom', 'HU', 40), call('Győr', 'HU', 70), call('Budapest-Keleti', 'HU', 160)]
  const out = trip(ride('RJX 63', ...calls))
  it('füllt mit KlimaTicket die Lücke ab der Grenze mit dem Fixpreis der MÁV', () => {
    const r = gaps(out, ['klima'])
    expect(r.free).toBe(false)
    expect(r.gaps).toHaveLength(1)
    expect(r.gaps[0]).toMatchObject({ fromBorder: true, lands: ['HU'], from: { name: 'Wien Hbf' }, to: { name: 'Budapest-Keleti' } })
    expect(offerFor(r.gaps[0], out, ['klima'])).toMatchObject({ second: 20, first: 30 })
    expect(offerFor(r.gaps[0], out, [])).toBeUndefined()
    const back = trip(ride('RJX 60', call('Budapest-Keleti', 'HU', 0), call('Győr', 'HU', 80), call('Wien Hbf', 'AT', 160)))
    const b = gaps(back, ['klima'])
    expect(b.gaps[0]).toMatchObject({ fromBorder: false, toBorder: true, to: { name: 'Wien Hbf' } })
    expect(b.parts.at(-1)).toMatchObject({ cover: 'border', after: true })
    expect(offerFor(b.gaps[0], back, ['klima'])).toBeDefined()
  })
  it('kennt Sopron als Ende des österreichischen Tarifs und bietet dort den Fixpreis nicht an', () => {
    const sopron = (min: number) => ({ ...call('Sopron', 'HU', min), lat: 47.6783, lon: 16.587 })
    const j = trip(ride('REX', call('Wien Meidling', 'AT', 0), sopron(70)), ride('IC 937', sopron(80), call('Győr', 'HU', 130), call('Budapest-Keleti', 'HU', 220)))
    const r = gaps(j, ['klima'])
    expect(r.parts.map((p) => p.cover)).toEqual(['free', 'pay', 'pay'])
    expect(r.gaps[0]).toMatchObject({ from: { name: 'Sopron' }, fromBorder: false })
    expect(offerFor(r.gaps[0], j, ['klima'])).toBeUndefined()
  })
  it('verbindet KlimaTicket und Deutschland-Ticket, aber nur im Nahverkehr', () => {
    const slow = trip(ride('RJ', call('Wien Hbf', 'AT', 0), call('Salzburg Hbf', 'AT', 150)), { ...ride('BRB RE5', { ...call('Salzburg Hbf', 'AT', 160), lat: 47.813, lon: 13.0457 }, call('Freilassing', 'DE', 168), call('München Hbf', 'DE', 270)), line: { name: 'BRB RE5', category: 'RE', mode: 'regional' } })
    expect(gaps(slow, ['klima', 'dticket'])).toMatchObject({ free: true, used: ['klima', 'dticket'] })
    const fast = trip(ride('RJ 60', call('Wien Hbf', 'AT', 0), call('Salzburg Hbf', 'AT', 150), call('München Hbf', 'DE', 250)))
    const r = gaps(fast, ['klima', 'dticket'])
    expect(r.gaps[0]).toMatchObject({ fromBorder: true, train: 'dticket' })
    expect(tipFor(r.gaps[0], r.used)?.source.url).toContain('bahn.de')
  })
  it('erkennt Buchs SG an der Lage, auch wenn nur Buchs dasteht', () => {
    const j = trip(ride('RJX 165', call('Zürich HB', 'CH', 0), { ...call('Buchs', 'CH', 70), lat: 47.169, lon: 9.4785 }, call('Feldkirch', 'AT', 90), call('Wien Hbf', 'AT', 480)))
    expect(gaps(j, ['klima', 'ga'])).toMatchObject({ free: true })
    expect(gaps(j, ['klima']).gaps).toMatchObject([{ from: { name: 'Zürich HB' }, to: { name: 'Buchs' } }])
  })
  it('verlangt für ein ganz abgedecktes Stück kein Ticket', () => {
    const j = trip(ride('RJ 372', call('Graz Hbf', 'AT', 0), call('Wien Hbf', 'AT', 155), call('Břeclav', 'CZ', 215), call('Brno hl.n.', 'CZ', 245)))
    const t = split(j, ['0.1'], ['klima'])
    expect(t.map((x) => x.pass)).toEqual(['klima', undefined])
    expect(worst(t)).toBe('yes')
    expect(worst(split(j, ['0.2'], ['klima']))).toBe('maybe')
    expect(tipFor(gaps(j, ['klima']).gaps[0], ['klima'])?.text).toContain('ČD')
  })
})
describe('Link zum Teilen', () => {
  const st = (name: string, lat: number, lon: number, country: string) => ({ id: `stop:${lat.toFixed(4)},${lon.toFixed(4)}`, name, lat, lon, country, kind: 'stop' as const })
  it('kommt so an, wie er losgeschickt wurde', () => {
    const plan = { from: st('Wien Hbf', 48.1851, 16.3778, 'AT'), to: st('Budapest-Keleti', 47.5002, 19.0839, 'HU'), date: '2027-01-14', time: '08:00', passes: ['klima' as const], train: 'RJX 63@2027-01-14T07:42', cuts: ['Győr', 'Tatabánya'] }
    expect(readPlan('?' + planQuery(plan))).toEqual(plan)
  })
  it('nimmt keinen Unsinn an', () => {
    expect(readPlan('')).toBeUndefined()
    expect(readPlan('?von=Wien~x~y~AT&nach=B~1~2~HU&am=2027-01-14')).toBeUndefined()
    expect(readPlan('?von=Wien~48~16~AT&nach=B~47~19~HU&am=morgen')).toBeUndefined()
    expect(readPlan('?von=Wien~48~16~AT&nach=B~47~19~HU&am=2027-01-14&karte=klima.gold')?.passes).toEqual(['klima'])
  })
})
