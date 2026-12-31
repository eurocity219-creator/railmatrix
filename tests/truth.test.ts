/** Fälle, in denen die App früher etwas Falsches gesagt hätte. Jeder stammt aus einer Prüfrunde. */
import { describe, expect, it } from 'vitest'
import type { BoardRow, Call, Moment, Trip } from '../shared/types.ts'
import { transfer } from '../src/lib/format.ts'
import { countryOf } from '../server/country.ts'
import { delaySteps } from '../server/delays.ts'
import { beName, beNumber, beUpdates } from '../server/enrich/be.ts'
import { fromDbf, fromTimetable, matches, parseTimetable } from '../server/enrich/de.ts'
import { fiUpdates } from '../server/enrich/fi.ts'
import { applyUpdates, mergeBoard, overlap, settle } from '../server/enrich/merge.ts'
import { serviceDay } from '../server/enrich/types.ts'
import { mergeTwins, tidy, toJourney, toLine } from '../server/motis.ts'

const soon = (min: number) => new Date(Math.floor(Date.now() / 60_000) * 60_000 + min * 60_000).toISOString()
const m = (plan: string, late?: number, basis: Moment['basis'] = 'predicted'): Moment => (late === undefined ? { plan, basis: 'plan' } : { plan, live: new Date(Date.parse(plan) + late * 60_000).toISOString(), basis })
const call = (name: string, arr?: Moment, dep?: Moment, more: Partial<Call> = {}): Call => ({ id: name, name, lat: 50, lon: 9, arr, dep, ...more })
const trip = (calls: Call[], name = 'ICE 1612', number = '1612'): Trip => ({ type: 'trip', tripId: 't', line: { name, category: name.split(' ')[0], number, mode: 'highspeed' }, calls, live: false, cancelled: false, notices: [], updatedAt: '' })
const far = (r: BoardRow): BoardRow => ({ ...r, line: { ...r.line, mode: 'longdistance' } })
const row = (name: string, number: string | undefined, plan: string, direction: string, more: Partial<BoardRow> = {}): BoardRow => ({ tripId: `${name}-${direction}`, line: { name, category: name.replace(/\d.*/, '').trim(), number, mode: 'suburban' }, direction, at: m(plan), cancelled: false, stopName: '', live: false, ...more })

describe('Falsche Auskünfte bleiben behoben', () => {
  it('verwechselt keine Züge derselben Linie in Gegenrichtung', () => {
    const plan = soon(5)
    const sol = { number: '30123', name: 'S S1', other: 'Solingen Hbf', plan, live: soon(40), track: '1', cancelled: true, reasons: [] }
    const dor = { number: '30124', name: 'S S1', other: 'Dortmund Hbf', plan, live: plan, soft: true, track: '2', reasons: [] }
    const rows = [row('S1', '30124', plan, 'Dortmund Hbf'), row('S1', '30123', plan, 'Solingen Hbf')]
    mergeBoard(rows, [sol, dor], 'dbf')
    expect(rows.map((r) => [r.track, r.cancelled])).toEqual([['2', false], ['1', true]])
    const unknown = [row('S1', undefined, plan, 'Dortmund Hbf'), row('S1', undefined, plan, 'Woanders')]
    mergeBoard(unknown, [sol, dor], 'dbf')
    expect(unknown[0].track).toBe('2')
    expect(matches({ number: '30123', name: 'S S1' }, '30124', 'S1')).toBe(false)
    expect(matches({ number: '9', name: 'ICE 9' }, '9', 'ICE 9')).toBe(true)
    expect(matches({ number: '1', name: 'S 1' }, '2', 'RE 2')).toBe(false)
  })
  it('hält "0 Minuten" ohne Beleg nicht für pünktlich', () => {
    const [near, far] = fromDbf([{ train: 'ICE 1', trainNumber: '1', scheduledDeparture: '12:00', delayDeparture: 0 }, { train: 'ICE 2', trainNumber: '2', scheduledDeparture: '12:00', delayDeparture: 4 }], false, Date.parse('2026-12-30T11:00:00Z'))
    expect([near.soft, far.soft]).toEqual([true, undefined])
    const t = trip([call('A', undefined, m(soon(10), 12)), call('B', m(soon(300)))])
    applyUpdates(t, [{ name: 'A', planDep: soon(10), dep: { at: soon(10), seen: false, soft: true } }], 'dbf')
    expect(t.calls[0].dep!.live).toBe(soon(22))
    applyUpdates(t, [{ name: 'B', planArr: soon(300), arr: { at: soon(300), seen: false, soft: true } }], 'be')
    expect(t.calls[1].arr!.basis).toBe('plan')
  })
  it('rechnet spätere Halte neu, wenn eine Landesquelle mehr weiß', () => {
    const t = trip([call('Hamburg', undefined, m(soon(-60), 0, 'observed')), call('Hannover', m(soon(10), 2), m(soon(13), 2)), call('Kassel', m(soon(70), 2), m(soon(72), 2)), call('Fulda', m(soon(100), 2))])
    applyUpdates(t, [{ name: 'Hannover', planDep: soon(13), dep: { at: soon(58), seen: false } }], 'dbf')
    expect(t.calls[3].arr).toMatchObject({ live: soon(145), basis: 'propagated', src: 'dbf' })
    expect(t.calls[0].dep!.live).toBe(soon(-60))
  })
  it('trennt Ankunft und Abfahrt bei Teilausfall', () => {
    const r = (stationShortCode: string, type: 'ARRIVAL' | 'DEPARTURE', scheduledTime: string, cancelled: boolean) => ({ stationShortCode, type, trainStopping: true, cancelled, scheduledTime })
    const { updates } = fiUpdates({ trainNumber: 1, trainType: 'IC', cancelled: false, timeTableRows: [r('HKI', 'DEPARTURE', soon(0), true), r('TPE', 'ARRIVAL', soon(90), true), r('TPE', 'DEPARTURE', soon(95), false), r('OL', 'ARRIVAL', soon(200), false)] })
    const t = trip([call('Helsinki', undefined, m(soon(0))), call('Tampere', m(soon(90)), m(soon(95))), call('Oulu', m(soon(200)))])
    applyUpdates(t, updates, 'fi')
    expect(t.calls.map((c) => [!!c.cancelled, !!c.arrCancelled, !!c.depCancelled])).toEqual([[true, false, false], [false, true, false], [false, false, false]])
    expect(t.cancelled).toBe(false)
    const be = beUpdates({ stops: { stop: [{ station: 'A', scheduledDepartureTime: '1' }, { station: 'Brugge', scheduledArrivalTime: '2', scheduledDepartureTime: '3', arrivalCanceled: '0', departureCanceled: '1', canceled: '1' }, { station: 'C', scheduledArrivalTime: '4', arrivalCanceled: '1' }] } })
    expect([be[1].arrCancelled, be[1].depCancelled, be[2].arrCancelled]).toEqual([undefined, true, true])
  })
  it('erkennt, dass ein Zug heute hier endet', () => {
    const base = { train: 'ICE 1', trainNumber: '1', scheduledArrival: '11:58', scheduledDeparture: '12:00', delayDeparture: 0, delayArrival: 0, isCancelled: 0 }
    const route = [{ name: 'Hamburg Hbf' }, { name: 'Hannover Hbf' }, { name: 'Göttingen', isCancelled: 1 }, { name: 'Kassel-Wilhelmshöhe', isCancelled: 1 }]
    const at = Date.parse('2026-12-30T11:00:00Z')
    expect(fromDbf([{ ...base, route }], false, at, 'Hannover Hbf')[0]).toMatchObject({ cancelled: true, dropped: ['Göttingen', 'Kassel-Wilhelmshöhe'] })
    expect(fromDbf([{ ...base, route }], true, at, 'Hannover Hbf')[0].cancelled).toBe(false)
  })
  it('nennt einen Zug ohne verbleibende Halte ausgefallen', () => {
    const t = trip([call('A', undefined, m(soon(1)), { depCancelled: true }), call('B', m(soon(9)), undefined, { arrCancelled: true })])
    settle(t)
    expect(t.cancelled).toBe(true)
  })
  it('fragt belgische S-Bahnen mit ihrer Linie ab', () => {
    const line = (name: string, category: string, number: string) => ({ name, category, number, mode: 'suburban' as const })
    expect(beName(line('S1', 'S', '1994'))).toBe('S11994')
    expect(beName(line('IC 2845', 'IC', '2845'))).toBe('IC2845')
    expect([beNumber('S11994'), beNumber('S322276'), beNumber('IC2845'), beNumber('L553')]).toEqual(['1994', '2276', '2845', '553'])
    expect(overlap(trip([call('A', undefined, m(soon(0))), call('B', m(soon(9)))]), [{ planDep: soon(1) }, { planArr: soon(9) }])).toBe(1)
  })
  it('legt nur dieselbe Fahrt zusammen', () => {
    const plan = soon(20)
    expect(mergeTwins([row('FLY1', '1', plan, 'Oslo Lufthavn', { track: '13' }), row('FLY1', '1', plan, 'Drammen', { track: '3' })])).toHaveLength(2)
    expect(mergeTwins([row('D 40749', '40749', plan, 'Wien Westbahnhof'), row('D 346', '346', plan, 'Wien Westbahnhof'), row('D 40007', '40007', plan, 'Wien Westbahnhof')].map(far)).map((r) => r.line.name)).toEqual(['D 346'])
    expect(mergeTwins([row('RJX 63', '63', plan, 'Salzburg Hbf'), row('IC 63', '63', plan, 'München Hbf')].map(far))).toHaveLength(1)
    expect(mergeTwins([row('EC 163', '163', plan, 'Graz Hbf'), row('EC 163', '163', plan, 'Buchs SG')])).toHaveLength(1)
  })
  it('behält den Betriebstag nach Mitternacht', () => {
    expect(serviceDay('20261230_24:04_ch_123')).toBe('2026-12-30')
    expect(serviceDay('x')).toBeUndefined()
  })
  it('ordnet Verspätung nur dort ein, wo sie belegt ist', () => {
    expect(delaySteps([call('A', undefined, m(soon(0), 1, 'observed')), call('B', m(soon(9), 1, 'propagated'), m(soon(10), 31))])).toEqual([{ from: 'A', to: 'B', dwell: false, minutes: 30 }])
    expect(delaySteps([call('A', undefined, m(soon(0))), call('B', m(soon(9)), m(soon(10), 45))])).toEqual([{ from: 'A', to: 'B', dwell: false, minutes: 45 }])
  })
  it('lässt widerrufene Meldungen weg', () => {
    const plan = `<timetable><s id="a"><tl c="IC" n="2307"/><dp pt="2612301200" ppth="B"/></s></timetable>`
    const chg = `<timetable><s id="a"><dp ct="2612301204"><m t="q" c="85" ts="2612301000"/><m t="q" c="88" ts="2612301100"/></dp></s></timetable>`
    expect(fromTimetable(parseTimetable(plan), parseTimetable(chg), false)[0].reasons).toEqual([])
  })
  it('kennt Grenzbahnhöfe und Inseln', () => {
    const places: [string, string | undefined, number, number, string | undefined][] = [
      ['Konstanz', 'de-DELFI_de:08335:6480', 47.6588, 9.1773, 'DE'], ['Jestetten', 'de-DELFI_de:08337:1', 47.652, 8.571, 'DE'], ['Westerland', 'de-DELFI_de:01054:1', 54.907, 8.3105, 'DE'],
      ['Puttgarden', 'x', 54.501, 11.226, 'DE'], ['Bodø', 'NSR:StopPlace:1', 67.2886, 14.3933, 'NO'], ['Hanko', 'x', 59.8226, 22.9702, 'FI'], ['Chiasso', 'ch_8505307', 45.8324, 9.0317, 'CH'],
      ['St. Margrethen', '8506311:0:1', 47.4531, 9.6382, 'CH'], ['Bregenz', 'at_at:48:1', 47.503, 9.7407, 'AT'], ['St. Margrethen ch', 'ch-opentransportdataswiss27_Parentch:1:sloid:6314', 47.4532, 9.6383, 'CH'], ['Brennero', 'it-trenitalia_02001', 47.0022, 11.5053, 'IT'], ['Buchs', 'x_Pch:1:sloid:9404', 47.169, 9.4785, 'CH'], ['Hegyeshalom', 'at-Railway-Current-Reference-Data-2026_hu:28007:51761:0', 47.9131, 17.1467, 'HU'], ['Hendaye', undefined, 43.3533, -1.7818, 'FR'],
      ['Nordsee', undefined, 56, 3, undefined], ['Bern', '8507000', 46.9489, 7.4391, 'CH'], ['Roma', 'it_830008409', 41.9, 12.5, 'IT'],
    ]
    expect(places.map(([n, id, la, lo]) => [n, countryOf(id, la, lo)])).toEqual(places.map(([n, , , , c]) => [n, c]))
  })
  it('macht aus fremden Zugnamen kurze', () => {
    const n = (displayName: string, agencyName = '', tripShortName?: string, mode = 'LONG_DISTANCE') => toLine({ mode, displayName, agencyName, tripShortName } as never).name
    expect([n('IC 61124/5 Krasiński (P84)'), n('EIP 3500/1 Ex03'), n('NTV 9939'), n('Ø Göteborg-Halmstad-Malmö-Københ', 'Öresundståg', undefined, 'REGIONAL_RAIL'), n('1073', 'Skånetrafiken', undefined, 'REGIONAL_RAIL')]).toEqual(['IC 61124', 'EIP 3500', 'Italo 9939', 'ÖTÅG', 'Skåne 1073'])
    expect(n('rail', 'Iarnród Éireann / Irish Rail', 'A100')).toBe('IÉ 100')
    expect([tidy('Estación de tren Barcelona-Sants'), tidy('Milano Centrale (Milan)'), tidy('BOLOGNA C.LE')]).toEqual(['Barcelona-Sants', 'Milano Centrale', 'Bologna C.le'])
  })
  it('erfindet keinen Fußweg innerhalb desselben Bahnhofs', () => {
    const p = (name: string, t: string) => ({ name, stopId: name, lat: 47.4, lon: 8.5, scheduledArrival: t, scheduledDeparture: t, arrival: t, departure: t })
    const leg = (mode: string, a: string, b: string, t: string, u: string, tripId?: string) => ({ mode, tripId, displayName: 'IC 3', from: p(a, t), to: p(b, u), startTime: t, endTime: u, duration: (Date.parse(u) - Date.parse(t)) / 1000 })
    const j = toJourney({ duration: 0, startTime: soon(0), endTime: soon(69), transfers: 0, legs: [leg('RAIL', 'Basel SBB', 'Zürich HB', soon(0), soon(60), 'x'), leg('WALK', 'Zürich HB', 'Zürich HB', soon(60), soon(69))] })
    expect([j.legs.length, j.arr.plan]).toEqual([1, soon(60)])
  })
  it('nennt einen Umstieg am selben Bahnsteig nicht verpasst', () => {
    const a = trip([call('Wien Hbf', undefined, m(soon(0))), call('St. Pölten Hbf', m(soon(30), 2), undefined, { track: '5' })])
    const b = trip([call('St. Pölten Hbf', undefined, m(soon(36)), { track: '5' }), call('Krems', m(soon(80)))])
    expect(transfer(a, b, 5).state).toBe('safe')
    expect(transfer(a, { ...b, calls: [{ ...b.calls[0], track: '9' }, b.calls[1]] }, 5).state).toBe('tight')
    expect(transfer(a, { ...b, calls: [{ ...b.calls[0], track: '9' }, b.calls[1]] }, 12).state).toBe('missed')
  })
})
