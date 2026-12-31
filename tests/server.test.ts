import { describe, expect, it } from 'vitest'
import type { BoardRow, Trip } from '../shared/types.ts'
import { countryAt } from '../server/country.ts'
import { currentDelay, delaySteps } from '../server/delays.ts'
import { beUpdates } from '../server/enrich/be.ts'
import { chUpdates } from '../server/enrich/ch.ts'
import { evaFor, fromDbf, fromTimetable, matches, nearest, parseTimetable } from '../server/enrich/de.ts'
import { fiUpdates } from '../server/enrich/fi.ts'
import { ieBoard, ieMovements, parseRows } from '../server/enrich/ie.ts'
import { applyUpdates, mergeBoard, propagate } from '../server/enrich/merge.ts'
import { noUpdates } from '../server/enrich/no.ts'
import { vaoUpdates } from '../server/enrich/at.ts'
import { sameStop } from '../server/enrich/types.ts'
import { decodePolyline } from '../server/polyline.ts'
import { clean, mergeTwins, type MStopTime, tidy, toLine, toTrip } from '../server/motis.ts'
import { encode } from '../server/demo/motis.ts'
import { localToUtc } from '../server/time.ts'
import { pickTurnaround } from '../server/turnaround.ts'

const stop = (name: string, at: Record<string, string>, more = {}) => ({ name, stopId: name, lat: 48.14, lon: 11.56, ...at, ...more })
const trip = (): Trip => toTrip({
  duration: 0, startTime: '', endTime: '', transfers: 0,
  legs: [{
    mode: 'HIGHSPEED_RAIL', tripId: 'x', displayName: 'ICE 1612', routeShortName: 'ICE', tripShortName: '1612', agencyName: 'DB Fernverkehr', realTime: true,
    duration: 3600, startTime: '2026-12-30T10:00:00Z', endTime: '2026-12-30T12:00:00Z',
    from: stop('München Hbf', { scheduledDeparture: '2026-12-30T10:00:00Z', departure: '2026-12-30T10:00:00Z', departureTimestampReason: 'OBSERVED' }, { track: '18', scheduledTrack: '18' }),
    intermediateStops: [
      stop('Nürnberg Hbf', { scheduledArrival: '2026-12-30T11:00:00Z', arrival: '2026-12-30T11:07:00Z', scheduledDeparture: '2026-12-30T11:03:00Z', departure: '2026-12-30T11:12:00Z', arrivalTimestampReason: 'OBSERVED', departureTimestampReason: 'PREDICTED' }),
    ],
    to: stop('Berlin Hbf', { scheduledArrival: '2026-12-30T12:00:00Z', arrival: '2026-12-30T12:09:00Z', arrivalTimestampReason: 'PREDICTED' }),
  }],
})

describe('Grundgerüst', () => {
  it('erkennt Länder', () => {
    expect(countryAt(48.185, 16.378)).toBe('AT')
    expect(countryAt(47.378, 8.54)).toBe('CH')
    expect(countryAt(52.525, 13.369)).toBe('DE')
    expect(countryAt(60.17, 24.94)).toBe('FI')
    expect(countryAt(50.835, 4.336)).toBe('BE')
    expect(countryAt(55, 5)).toBeUndefined()
  })
  it('macht aus Rohnamen lesbare Zugnamen', () => {
    const l = (displayName: string, tripShortName?: string, mode = 'HIGHSPEED_RAIL') => toLine({ mode, displayName, tripShortName } as never)
    expect(l('RJX', '00068')).toMatchObject({ name: 'RJX 68', category: 'RJX', number: '68' })
    expect(l('ICE1612')).toMatchObject({ name: 'ICE 1612', number: '1612' })
    expect(l('S1', '29700', 'SUBURBAN')).toMatchObject({ name: 'S1', category: 'S', number: '29700' })
    expect(l('RE 5', undefined, 'REGIONAL_RAIL').number).toBeUndefined()
    expect(l('RE5 (79004)', undefined, 'REGIONAL_RAIL')).toMatchObject({ name: 'RE 5', number: '79004', mode: 'regional' })
    expect(l('EuroNight 50462', undefined, 'NIGHT_RAIL')).toMatchObject({ name: 'EN 50462', number: '50462' })
    expect(l('WB 998', undefined, 'REGIONAL_RAIL')).toMatchObject({ mode: 'longdistance', number: '998' })
    expect(l('railjet xpress 162')).toMatchObject({ name: 'RJX 162', category: 'RJX' })
  })
  it('entfernt HTML aus Meldungen', () => {
    expect(clean('<p>Gleis&nbsp;5 &amp; 6</p><br/>gesperrt<script>x</script>')).toBe('Gleis 5 & 6\ngesperrtx')
  })
  it('kodiert Linienzüge verlustfrei', () => {
    const pts: [number, number][] = [[48.18512, 16.37781], [-12.5, -70.25], [60.1, 24.9]]
    expect(decodePolyline(encode(pts, 5), 5)).toEqual(pts.map(([a, o]) => [o, a]))
    expect(decodePolyline(encode(pts, 7), 7)).toEqual(pts.map(([a, o]) => [o, a]))
  })
  it('rechnet Ortszeit um, auch bei der Zeitumstellung', () => {
    expect(new Date(localToUtc(2026, 12, 30, 23, 5, 'Europe/Berlin')).toISOString()).toBe('2026-12-30T22:05:00.000Z')
    expect(new Date(localToUtc(2026, 7, 1, 8, 0, 'Europe/Helsinki')).toISOString()).toBe('2026-07-01T05:00:00.000Z')
    expect(new Date(localToUtc(2027, 3, 28, 3, 30, 'Europe/Vienna')).toISOString()).toBe('2027-03-28T01:30:00.000Z')
    expect(new Date(nearest('00:10', Date.parse('2026-12-30T22:50:00Z'), 'Europe/Berlin')).toISOString()).toBe('2026-12-30T23:10:00.000Z')
  })
  it('vergleicht Bahnhofsnamen tolerant', () => {
    expect(sameStop('St. Pölten Hauptbahnhof', 'St.Pölten Hbf')).toBe(true)
    expect(sameStop('Linz Hbf', 'Lienz')).toBe(false)
    expect(sameStop('Luik-Guillemins / Liège-Guillemins', 'Liège-Guillemins')).toBe(true)
    expect(tidy('Wien Hauptbahnhof')).toBe('Wien Hbf')
    expect(tidy('Dachau Bahnhof')).toBe('Dachau')
    expect(tidy('Brig, Bahnhof')).toBe('Brig, Bahnhof')
    expect(tidy('Hauptbahnhof')).toBe('Hauptbahnhof')
    expect(tidy('REGGIO DI CALABRIA CENTRALE')).toBe('Reggio di Calabria Centrale')
    expect(tidy('ZUERICH HB')).toBe('Zuerich HB')
    expect(tidy('Drammen stasjon')).toBe('Drammen')
    expect(tidy('CERN')).toBe('CERN')
    expect(tidy('S Südkreuz Bhf (Berlin)')).toBe('Berlin Südkreuz')
    expect(tidy('S+U Berlin Hbf')).toBe('Berlin Hbf')
    expect(tidy('S Potsdam Hauptbahnhof')).toBe('Potsdam Hbf')
    expect(tidy('Braunschweig, Hbf')).toBe('Braunschweig Hbf')
    expect(sameStop('Frankfurt (Main) Hbf', 'Frankfurt(Main)Hbf')).toBe(true)
  })
})

describe('Verspätung', () => {
  it('findet, wo sie entstand und abgebaut wurde', () => {
    expect(delaySteps(trip().calls)).toEqual([
      { from: 'München Hbf', to: 'Nürnberg Hbf', dwell: false, minutes: 7 },
      { from: 'Nürnberg Hbf', to: 'Nürnberg Hbf', dwell: true, minutes: 2 },
    ])
  })
  it('nennt die Verspätung am nächsten Halt', () => {
    expect(currentDelay(trip().calls, Date.parse('2026-12-30T11:08:00Z'))).toBe(9)
    expect(currentDelay(trip().calls, Date.parse('2026-12-30T13:00:00Z'))).toBe(9)
  })
  it('rechnet eine einzelne Angabe auf spätere Halte hoch', () => {
    const t = trip()
    for (const c of t.calls) for (const k of ['arr', 'dep'] as const) if (c[k]) c[k] = { plan: c[k]!.plan, basis: 'plan' }
    applyUpdates(t, [{ name: 'Nürnberg Hbf', planDep: '2026-12-30T11:03:00.000Z', dep: { at: '2026-12-30T11:23:00.000Z', seen: false }, track: '9' }], 'dbf')
    propagate(t.calls, 'transitous')
    expect(t.calls[0].dep!.basis).toBe('plan')
    expect(t.calls[1]).toMatchObject({ track: '9', dep: { basis: 'predicted', src: 'dbf' } })
    expect(t.calls[2].arr).toMatchObject({ live: '2026-12-30T12:20:00.000Z', basis: 'propagated', src: 'dbf' })
  })
})

describe('Deutschland', () => {
  const plan = `<timetable station='Bochum Hbf'><s id="A-2612301000-3"><tl f="F" t="p" o="80" c="ICE" n="1612"/><ar pt="2612301158" pp="4" ppth="M&#252;nchen Hbf|N&#252;rnberg Hbf"/><dp pt="2612301200" pp="4" ppth="Essen Hbf|K&#246;ln Hbf"/></s><s id="B-2612301000-1"><tl c="RE" n="4711"/><dp pt="2612301205" pp="1" l="5" ppth="Hamm"/></s></timetable>`
  const chg = `<timetable eva="1"><s id="A-2612301000-3" eva="1"><m id="q1" t="q" c="80" ts="2612301000"/><ar ct="2612301206"><m id="r1" t="d" c="48" ts="2612301100"/><m id="r2" t="d" c="36" ts="2612301130"/></ar><dp ct="2612301209" cp="6"><m id="r1" t="d" c="48" ts="2612301100"/><m id="r2" t="d" c="36" ts="2612301130"/></dp></s><s id="B-2612301000-1" eva="1"><dp cs="c" clt="2612301100"/></s></timetable>`
  it('liest das XML der Timetables-Schnittstelle', () => {
    const [a, b] = fromTimetable(parseTimetable(plan), parseTimetable(chg), false)
    expect(a).toMatchObject({ number: '1612', category: 'ICE', other: 'Köln Hbf', plan: '2026-12-30T11:00:00.000Z', live: '2026-12-30T11:09:00.000Z', track: '6', planTrack: '4', cancelled: false })
    expect(a.reasons.map((r) => [r.text, r.kind])).toEqual([['Technische Störung am Zug', 'delay'], ['Verspätung aus vorheriger Fahrt', 'delay'], ['Abweichende Wagenreihung', 'quality']])
    expect(b).toMatchObject({ name: 'RE 5', number: '4711', cancelled: true })
  })
  it('liest die DBF-Tafel', () => {
    const [r] = fromDbf([{ train: 'S S1', trainNumber: '30123', destination: 'Solingen Hbf', scheduledDeparture: '00:04', delayDeparture: 12, isCancelled: 0, platform: '2', scheduledPlatform: '2', messages: { delay: [{ text: 'Signalstörung' }, { text: 'Polizeieinsatz' }], qos: [] } }], false, Date.parse('2026-12-30T22:55:00Z'))
    expect(r).toMatchObject({ number: '30123', plan: '2026-12-30T23:04:00.000Z', live: '2026-12-30T23:16:00.000Z' })
    expect(r.reasons[1].textEn).toBe('Police operation')
    expect(matches(r, undefined, 'S1')).toBe(true)
  })
  it('findet die Bahnhofsnummer über die Lage', () => {
    expect(evaFor({ name: 'München Hauptbahnhof', lat: 48.1402, lon: 11.56 })?.eva).toBe(8000261)
    expect(evaFor({ name: 'Berlin Hbf', lat: 52.5251, lon: 13.3694 })?.name).toMatch(/^Berlin Hbf/)
    expect(evaFor({ name: 'Nirgendwo', lat: 40, lon: -30 })).toBeUndefined()
  })
  it('trägt Echtzeit und Gründe in die Tafel ein', () => {
    const row = (name: string, number: string | undefined, at: string, direction: string): BoardRow => ({ tripId: name, line: { name, category: name.split(' ')[0], number, mode: 'highspeed' }, direction, at: { plan: at, basis: 'plan' }, cancelled: false, stopName: '', live: false, track: '4' })
    const rows = [row('ICE 1612', '1612', '2026-12-30T11:00:00Z', 'Köln Hbf'), row('ICE 9', '9', '2026-12-30T11:00:00Z', 'Basel')]
    expect(mergeBoard(rows, fromTimetable(parseTimetable(plan), parseTimetable(chg), false), 'db').hits).toBe(1)
    expect(rows[0]).toMatchObject({ track: '6', planTrack: '4', live: true, src: 'db' })
    expect(rows[1].reasons).toBeUndefined()
  })
})

describe('Doppelte Datensätze', () => {
  it('legt Grenzzüge zusammen und behält Echtzeit und Gleis', () => {
    const base = { direction: 'Zürich HB', cancelled: false, stopName: 'Wien Hbf' }
    const [r, ...rest] = mergeTwins([
      { ...base, tripId: 'at', line: { name: 'EN 40462', category: 'EN', number: '40462', mode: 'night', operator: 'ÖBB' }, at: { plan: '2026-12-30T22:28:00Z', basis: 'plan' }, track: '8', live: false },
      { ...base, tripId: 'hu', line: { name: 'EN 40462', category: 'EN', number: '40462', mode: 'night' }, at: { plan: '2026-12-30T22:28:00Z', live: '2026-12-30T22:35:00Z', basis: 'predicted' }, live: true },
      { ...base, tripId: 'x', line: { name: 'EN 462', category: 'EN', number: '462', mode: 'night' }, at: { plan: '2026-12-30T22:28:00Z', basis: 'plan' }, live: false },
    ])
    expect(r).toMatchObject({ tripId: 'hu', track: '8', live: true, line: { operator: 'ÖBB' } })
    // EN 462 zur selben Minute ans selbe Ziel ist derselbe Zug
    expect(r.line.name).toBe('EN 462')
    expect(rest).toHaveLength(0)
  })
})

describe('Weitere Länder', () => {
  const now = Date.parse('2026-12-30T11:00:00Z')
  it('Schweiz', () => {
    const [a, b] = chUpdates({ passList: [
      { station: { name: 'Bern' }, departure: '2026-12-30T11:31:00+0100', delay: 2, platform: '4', prognosis: { departure: '2026-12-30T11:33:00+0100', capacity2nd: 2 } },
      { station: { name: 'Zürich HB' }, arrival: '2026-12-30T12:28:00+0100', platform: '31', prognosis: { arrival: '2026-12-30T12:29:00+0100', platform: '32' } },
    ] }, now)
    expect(a).toMatchObject({ planDep: '2026-12-30T10:31:00.000Z', dep: { at: '2026-12-30T10:33:00.000Z', seen: true }, load: { second: 2 } })
    expect(b).toMatchObject({ arr: { seen: false }, track: '32', planTrack: '31' })
  })
  it('Finnland', () => {
    const row = (stationShortCode: string, type: 'ARRIVAL' | 'DEPARTURE', scheduledTime: string, more = {}) => ({ stationShortCode, type, trainStopping: true, cancelled: false, scheduledTime, ...more })
    const { updates, causes } = fiUpdates({ trainNumber: 27, trainType: 'IC', cancelled: false, timeTableRows: [
      row('HKI', 'DEPARTURE', '2026-12-30T10:19:00.000Z', { actualTime: '2026-12-30T10:19:32.000Z', commercialTrack: '7' }),
      { ...row('ILA', 'ARRIVAL', '2026-12-30T10:22:00.000Z'), trainStopping: false },
      row('TPE', 'ARRIVAL', '2026-12-30T12:00:00.000Z', { liveEstimateTime: '2026-12-30T12:09:00.000Z', causes: [{ categoryCode: 'T', detailedCategoryCode: 'T1' }] }),
      row('TPE', 'DEPARTURE', '2026-12-30T12:05:00.000Z', { liveEstimateTime: '2026-12-30T12:12:00.000Z' }),
    ] })
    expect(updates).toHaveLength(2)
    expect(updates[1]).toMatchObject({ planArr: '2026-12-30T12:00:00.000Z', planDep: '2026-12-30T12:05:00.000Z', dep: { seen: false } })
    expect(causes).toEqual([{ code: 'T', detail: 'T1', at: 'TPE' }])
  })
  it('Norwegen', () => {
    const c = { aimedArrivalTime: '2026-12-30T12:00:00+01:00', aimedDepartureTime: '2026-12-30T12:00:00+01:00', expectedArrivalTime: '2026-12-30T12:04:00+01:00', expectedDepartureTime: '2026-12-30T12:05:00+01:00', realtime: true, cancellation: false }
    const [a, b] = noUpdates({ estimatedCalls: [c, { ...c, realtime: false }] })
    expect(a.arr).toBeUndefined()
    expect(a.dep).toEqual({ at: '2026-12-30T11:05:00.000Z', seen: false })
    expect(b.arr).toBeUndefined()
  })
  it('Belgien', () => {
    const t = String(now / 1000)
    const [a, b] = beUpdates({ stops: { stop: [
      { station: 'Oostende', scheduledDepartureTime: t, departureDelay: '120', left: '1', platforminfo: { name: '5', normal: '1' } },
      { station: 'Brugge', scheduledArrivalTime: t, arrivalDelay: '180', arrived: '0', platform: '?', canceled: '1' },
    ] } })
    expect(a).toMatchObject({ dep: { at: '2026-12-30T11:02:00.000Z', seen: true }, track: '5' })
    expect(b).toMatchObject({ arr: { at: '2026-12-30T11:03:00.000Z' }, track: undefined, arrCancelled: true })
  })
  it('Österreich (vorbereitet)', () => {
    const [a] = vaoUpdates([{ name: 'RJX 68', date: '2026-12-30', time: '23:55:00', rtDate: '2026-12-31', rtTime: '00:07:00', track: '7', rtTrack: '9', direction: 'München Hbf' }])
    expect(a).toMatchObject({ number: '68', plan: '2026-12-30T22:55:00.000Z', live: '2026-12-30T23:07:00.000Z', track: '9', planTrack: '7' })
  })
})

describe('Wende', () => {
  const entry = (id: string, at: string, track: string, more: Partial<MStopTime> = {}): MStopTime => ({
    tripId: id, mode: 'HIGHSPEED_RAIL', displayName: `ICE ${id}`, routeShortName: 'ICE', agencyName: 'DB Fernverkehr', realTime: true,
    tripFrom: stop('Berlin Hbf', {}), tripTo: stop('München Hbf', {}),
    place: stop('München Hbf', { scheduledArrival: at, arrival: new Date(Date.parse(at) + 8 * 60000).toISOString() }, { track, scheduledTrack: track }), ...more,
  })
  it('findet den Zubringer am selben Gleis', () => {
    const t = pickTurnaround(trip(), [entry('1', '2026-12-30T09:30:00Z', '18'), entry('2', '2026-12-30T09:40:00Z', '20'), entry('3', '2026-12-30T08:00:00Z', '18')], 'before')
    expect(t).toMatchObject({ tripId: '1', certainty: 'likely', planMinutes: 30, liveMinutes: 22, place: 'Berlin Hbf' })
    expect(t!.evidence).toEqual(['track', 'line', 'operator', 'route'])
  })
  it('verwirft ihn, wenn das Gleis dazwischen belegt war', () => {
    const through = entry('9', '2026-12-30T09:50:00Z', '18', { agencyName: 'BRB', tripTo: stop('Salzburg Hbf', {}) })
    expect(pickTurnaround(trip(), [entry('1', '2026-12-30T09:30:00Z', '18'), through], 'before')).toBeUndefined()
  })
  it('rät nicht bei fremdem Betreiber', () => {
    expect(pickTurnaround(trip(), [entry('1', '2026-12-30T09:30:00Z', '20', { agencyName: 'FlixTrain' })], 'before')).toBeUndefined()
  })
})

describe('Irland', () => {
  const near = Date.parse('2026-12-31T17:00:00Z')
  it('liest Tafel und Fahrtverlauf', () => {
    const xml = `<ArrayOfObjStationData><objStationData><Traincode>E109 </Traincode><Origin>Malahide</Origin><Destination>Bray</Destination><Status>En Route</Status><Late>6</Late><Exparrival>17:09</Exparrival><Expdepart>17:10</Expdepart><Scharrival>17:03</Scharrival><Schdepart>17:04</Schdepart><Traindate>31 Dec 2026</Traindate><Traintype>DART</Traintype></objStationData><objStationData><Traincode>A200</Traincode><Destination>Belfast</Destination><Status>No Information</Status><Late>0</Late><Scharrival>00:00</Scharrival><Schdepart>17:20</Schdepart></objStationData></ArrayOfObjStationData>`
    const [a, b] = ieBoard(parseRows(xml, 'objStationData'), false, near)
    expect(a).toMatchObject({ number: '109', other: 'Bray', plan: '2026-12-31T17:04:00.000Z', live: '2026-12-31T17:10:00.000Z', soft: undefined })
    expect(b.soft).toBe(true)
    expect(ieBoard(parseRows(xml, 'objStationData'), true, near)).toHaveLength(1)
    const row = (o: Record<string, string>) => `<objTrainMovements>${Object.entries(o).map(([k, v]) => `<${k}>${v}</${k}>`).join('')}</objTrainMovements>`
    const moves = ieMovements(parseRows(row({ LocationFullName: 'Malahide', LocationType: 'O', ScheduledDeparture: '16:40:00', Departure: '16:44:30' }) + row({ LocationFullName: 'X', LocationType: 'T', ScheduledDeparture: '16:50:00' }) + row({ LocationFullName: 'Bray', LocationType: 'D', ScheduledArrival: '17:40:00', Arrival: '' }), 'objTrainMovements'), near)
    expect(moves).toHaveLength(2)
    expect(moves[0]).toMatchObject({ planDep: '2026-12-31T16:40:00.000Z', dep: { at: '2026-12-31T16:44:00.000Z', seen: true } })
    expect(moves[1].arr).toBeUndefined()
  })
  it('stellt nackten Zugnummern den Betreiber voran', () => {
    expect(toLine({ mode: 'LONG_DISTANCE', displayName: '429', agencyName: 'SJ' } as never).name).toBe('SJ 429')
    expect(toLine({ mode: 'HIGHSPEED_RAIL', displayName: 'TGV 6501', agencyName: 'OUIGO Espana' } as never).name).toBe('OUIGO 6501')
    expect(toLine({ mode: 'SUBURBAN', displayName: '41', agencyName: 'SL' } as never).name).toBe('41')
  })
})
