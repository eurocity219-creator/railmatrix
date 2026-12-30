import { describe, expect, it } from 'vitest'
import type { Call, Journey, TripLeg } from '../shared/types.ts'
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
