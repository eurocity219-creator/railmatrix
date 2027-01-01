import { describe, expect, it } from 'vitest'
import { account, memoryVault, vaultCheck } from '../server/account.ts'
import { beFormation } from '../server/enrich/be.ts'
import { crossCheck } from '../server/enrich/merge.ts'
import { crsFor, gbReason, gbStops, gbUpdates } from '../server/enrich/gb.ts'
import { seReasons, seStops, signature } from '../server/enrich/se.ts'
import { fiFormation } from '../server/enrich/fi.ts'
import { lineName } from '../server/lines.ts'
import { toLine } from '../server/motis.ts'
import { decodePolyline, encodePolyline } from '../server/polyline.ts'
import { brief } from '../server/photo.ts'
import { thin } from '../server/reach.ts'
import { LANDMARKS, passing } from '../shared/landmarks.ts'
import { vagonweb } from '../shared/rolling.ts'
import type { Line, Trip } from '../shared/types.ts'
import { mergeRides, newKey, open, seal, tidyKey } from '../src/lib/account.ts'
import { measure } from '../src/lib/measure.ts'
import type { Ride } from '../src/lib/ride.ts'

const line = (name: string, more: Partial<Line> = {}): Line => ({ name, category: name.split(' ')[0], number: name.split(' ')[1], mode: 'regional', operator: 'ÖBB Personenverkehr', ...more })
describe('Liniennamen', () => {
  it('nennt die Linie statt der Zugnummer', () => {
    expect(lineName(line('R 1504'), 'Salzburg Hbf', 'Saalfelden')).toMatchObject({ name: 'R 3', number: '1504' })
    expect(lineName(line('REX 5303'), 'Innsbruck Hbf', 'Kufstein').name).toBe('REX 2')
    expect(lineName(line('REX 1561'), 'Schwarzach-St.Veit', 'Salzburg Hbf', '20261231_08:49_at-Railway-Current-Reference-Data-2027_7.TA.2-RX3-T-j27-1.5.R')).toMatchObject({ name: 'REX 3', number: '1561' })
    expect(lineName(line('CJX 22919'), undefined, undefined, '20261231_07:49_at-Railway-Current-Reference-Data-2027_1.TA.2-CX9-T-j27-1.1.H').name).toBe('CJX 9')
    expect(lineName(line('SZ 7923', { category: 'SZ', operator: 'GYSEV' }), 'Wien Hbf', 'Pamhagen-Pomogy').name).toBe('REX 63')
    expect(lineName(line('S 17373'), undefined, undefined, '20261231_07:49_at-Railway-Current-Reference-Data-2027_1.TA.1-ST3-j27-1.1.H').name).toBe('S3')
    expect(lineName(line('CJX 22912'), 'Payerbach-Reichenau', 'Wien Hbf').name).toBe('CJX 9')
    expect(lineName(line('REX 2623'), 'Wien Hbf', 'Eisenstadt').name).toBe('REX 64')
    expect(lineName(line('REX 7810'), 'Wien Hbf', 'Eisenstadt').name).toBe('REX 65')
  })
  it('kennt S-Bahnen und WESTbahn auch in deutschen Daten', () => {
    expect(lineName(line('3', { mode: 'suburban', operator: 'Salzburg AG' }), undefined, undefined, '20270101_20:31_de-DELFI_3517831263').name).toBe('S3')
    expect(toLine({ mode: 'REGIONAL_RAIL', displayName: 'DRF 968', agencyName: 'WESTbahn', tripId: '20270101_18:08_de-DELFI_3532840726' })).toMatchObject({ name: 'WB 968', mode: 'longdistance' })
    expect(toLine({ mode: 'REGIONAL_RAIL', displayName: 'DRF 28919', agencyName: 'DB Fernverkehr', tripId: 'x_de-DELFI_1' }).name).toBe('DRF 28919')
  })
  it('rät nicht: Ohne Beleg bleibt nur die Gattung', () => expect(lineName(line('REX 3905'), 'Linz Hbf', 'Selzthal')).toMatchObject({ name: 'REX', number: '3905' }))
  it('lässt echte Linien und Fernzüge in Ruhe', () => {
    for (const n of ['S1', 'REX 3', 'RJX 269', 'IR 610']) expect(lineName(line(n), 'Wien Hbf', 'Linz Hbf').name).toBe(n)
    expect(lineName(line('RB 100', { operator: 'DB Regio' }), 'A', 'B').name).toBe('RB 100')
  })
  it('ergänzt die Gattung bei Schweizer Zügen aus deutschen Daten', () => {
    expect(lineName(line('75', { operator: 'SBB', category: '' })).name).toBe('IR 75')
    expect(lineName(line('9', { operator: 'SBB', category: '', mode: 'suburban' })).name).toBe('S9')
  })
})

describe('Konto', () => {
  const id = 'a'.repeat(32)
  const auth = 'b'.repeat(64)
  it('speichert, lädt und löscht nur mit dem richtigen Schlüssel', async () => {
    const v = memoryVault()
    expect((await account({ op: 'load', id, auth }, v)).status).toBe(404)
    expect((await account({ op: 'save', id, auth, rev: 0, data: 'QQ==' }, v)).body).toEqual({ state: 'ok', rev: 1 })
    expect((await account({ op: 'load', id, auth }, v)).body).toMatchObject({ state: 'ok', rev: 1, data: 'QQ==' })
    const thief = 'c'.repeat(64)
    for (const op of ['load', 'save', 'delete']) expect((await account({ op, id, auth: thief, rev: 1, data: 'Qg==' }, v)).status).toBe(404)
    expect((await account({ op: 'delete', id, auth }, v)).status).toBe(200)
    expect((await account({ op: 'load', id, auth }, v)).status).toBe(404)
  })
  it('überschreibt keinen neueren Stand eines anderen Geräts', async () => {
    const v = memoryVault()
    await account({ op: 'save', id, auth, rev: 0, data: 'QQ==' }, v)
    await account({ op: 'save', id, auth, rev: 1, data: 'Qg==' }, v)
    expect(await account({ op: 'save', id, auth, rev: 1, data: 'Qw==' }, v)).toMatchObject({ status: 409, body: { state: 'newer', rev: 2, data: 'Qg==' } })
  })
  it('nimmt nichts Ungültiges an', async () => {
    for (const x of [undefined, {}, { op: 'save', id, auth, data: '<x>' }, { op: 'save', id: '../x', auth, data: 'QQ==' }, { op: 'zap', id, auth }]) expect((await account(x, memoryVault())).status).toBe(400)
  })
  it('verschlüsselt auf dem Gerät und verzeiht Tippfehler im Schlüssel', async () => {
    const key = newKey()
    expect(key).toMatch(/^([0-9A-Z]{4}-){5}[0-9A-Z]{4}$/)
    expect(tidyKey(key.toLowerCase().replace(/-/g, ' '))).toBe(key)
    expect(tidyKey('kurz')).toBeUndefined()
    const k = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
    const p = { v: 1 as const, name: 'Zoë', rides: [] }
    const box = await seal(p, k)
    expect(atob(box)).not.toContain('Zo')
    expect(await open(box, k)).toEqual(p)
  })
  it('führt Geräte zusammen, der jüngere Stand gewinnt auch beim Löschen', () => {
    const r = (i: string, at: number, gone?: boolean) => ({ id: i, at, gone, dep: '2026-01-01' }) as Ride
    expect(mergeRides([r('a', 1), r('b', 5)], [r('a', 2, true), r('b', 4, true), r('c', 1)]).map((x) => [x.id, !!x.gone]).sort()).toEqual([['a', true], ['b', false], ['c', false]])
  })
})

describe('Kilometer und Strecken', () => {
  it('kodiert Wege verlustarm', () => {
    const p: [number, number][] = [[16.3778, 48.1851], [15.4163, 47.0727], [-3.70001, 40.4]]
    decodePolyline(encodePolyline(p, 5), 5).forEach((q, i) => { expect(q[0]).toBeCloseTo(p[i][0], 4); expect(q[1]).toBeCloseTo(p[i][1], 4) })
  })
  it('misst Kilometer je Land', () => {
    const m = measure([[16.3778, 48.1851], [16.8, 48.0], [17.1467, 47.9134], [17.63, 47.68], [19.08, 47.5]])
    expect(m.km).toBeGreaterThan(200)
    expect(m.km).toBeLessThan(230)
    expect(Object.keys(m.lands).sort()).toEqual(['AT', 'HU'])
    expect(m.lands.AT! + m.lands.HU!).toBeCloseTo(m.km, -1)
  })
  it('erkennt den Basistunnel, aber nicht auf der Bergstrecke', () => {
    const g = LANDMARKS.find((m) => m.id === 'gotthard-basis')!
    const south: [number, number] = [8.95, 46.35]
    expect(passing([[8.63, 46.86], g.a, g.b!, south]).map((x) => x.mark.id)).toContain('gotthard-basis')
    const old: [number, number][] = [[8.63, 46.86], g.a, [8.60, 46.77], [8.66, 46.72], [8.589, 46.666], [8.604, 46.528], [8.75, 46.47], [8.70, 46.50], [8.80, 46.48], [8.76, 46.44], [8.88, 46.42], g.b!, south]
    const ids = passing(old).map((x) => x.mark.id)
    expect(ids).toContain('gotthard')
    expect(ids).not.toContain('gotthard-basis')
  })
  it('zeigt nichts, was noch gebaut wird, als Teil einer Fahrt', () => {
    const s = LANDMARKS.find((m) => m.id === 'semmering-basis')!
    expect(passing([s.a, s.b!]).some((x) => x.mark.building)).toBe(false)
  })
  it('hat für jedes Wahrzeichen einen Text in beiden Sprachen und eine eigene Kennung', () => {
    expect(new Set(LANDMARKS.map((m) => m.id)).size).toBe(LANDMARKS.length)
    // Ohne Beleg fehlt unser Satz, dann in beiden Sprachen. Der Artikel ist immer da.
    for (const m of LANDMARKS) {
      expect(m.wiki.length, m.id).toBeGreaterThan(2)
      expect(Boolean(m.note), m.id).toBe(Boolean(m.noteEn))
    }
  })
  it('behält je Ort den schnellsten Eintrag', () => expect(thin([{ name: 'A', lat: 48, lon: 16, minutes: 50, trains: 2 }, { name: 'A Gleis 2', lat: 48.0001, lon: 16.0001, minutes: 40, trains: 1 }])).toHaveLength(1))
})

describe('Gegenprüfung', () => {
  const at = (h: string) => `2026-12-31T${h}:00.000Z`
  const call = (name: string, plan: string, live?: string) => ({ name, lat: 0, lon: 0, dep: { plan: at(plan), live: live && at(live), basis: live ? 'predicted' : 'plan' } })
  const trip = { line: line('IC 5'), calls: [call('Bern', '10:00', '10:03'), call('Olten', '10:30', '10:33'), call('Zürich', '11:00', '11:03')] } as unknown as Trip
  it('vergleicht am nächsten Halt und überdeckt keine Quelle', () => {
    const c = crossCheck(trip, 'transitous', [{ id: 'ch', updates: [{ name: 'Olten', planDep: at('10:30'), dep: { at: at('10:38'), seen: false } }] }], Date.parse(at('10:10')))!
    expect(c).toMatchObject({ stop: 'Olten', values: [{ src: 'transitous', delay: 3 }, { src: 'ch', delay: 8 }] })
    expect(trip.calls[1].dep!.live).toBe(at('10:33'))
  })
  it('schweigt, wenn nur eine Quelle etwas weiß', () => expect(crossCheck(trip, 'transitous', [], 0)).toBeUndefined())
})

it('prüft den Speicher, ohne etwas zu hinterlassen', async () => {
  const v = memoryVault()
  const kept: string[] = []
  expect(await vaultCheck({ ...v, write: async (id, d) => { kept.push(id); await v.write(id, d) } })).toMatchObject({ ok: true })
  expect(await v.read(kept[0])).toBeUndefined()
})

describe('Schweden', () => {
  it('fügt Ankunft und Abfahrt zusammen', () => {
    const base = { AdvertisedTrainIdent: '527', LocationSignature: 'Lp' }
    const [a, b] = seStops([
      { ...base, LocationSignature: 'Cst', ActivityType: 'Avgang', AdvertisedTimeAtLocation: '2026-12-31T10:21:00.000+01:00', TimeAtLocation: '2026-12-31T10:23:00.000+01:00', TrackAtLocation: '11' },
      { ...base, ActivityType: 'Ankomst', AdvertisedTimeAtLocation: '2026-12-31T12:00:00.000+01:00', EstimatedTimeAtLocation: '2026-12-31T12:09:00.000+01:00', TrackAtLocation: '1' },
      { ...base, ActivityType: 'Avgang', AdvertisedTimeAtLocation: '2026-12-31T12:03:00.000+01:00', Canceled: true },
    ])
    expect(a).toMatchObject({ planDep: '2026-12-31T09:21:00.000Z', dep: { at: '2026-12-31T09:23:00.000Z', seen: true }, track: '11' })
    expect(b).toMatchObject({ planArr: '2026-12-31T11:00:00.000Z', arr: { at: '2026-12-31T11:09:00.000Z', seen: false }, depCancelled: true, track: '1' })
  })
  it('trennt Gründe von Folgen', () => {
    expect(seReasons([{ Description: 'Spårändrat' }, { Description: 'Signalfel' }, { Description: 'Kort tåg' }]).map((r) => r.text)).toEqual(['Signalstörung'])
    expect(signature([{ LocationSignature: 'Cst', AdvertisedLocationName: 'Stockholm C', Geometry: { WGS84: 'POINT (18.058151 59.330136)' } }], 59.33, 18.0586)).toBe('Cst')
  })
})

describe('Großbritannien', () => {
  const near = Date.parse('2026-12-31T10:00:00Z')
  const board = { trainServices: [
    { std: '10:00', etd: '10:07', platform: '4', operator: 'LNER', destination: [{ locationName: 'Edinburgh Waverley' }], delayReason: 'This service has been delayed by a points failure', subsequentCallingPoints: [{ callingPoint: [{ locationName: 'York', crs: 'YRK', st: '11:52', et: '11:58' }, { locationName: 'Edinburgh Waverley', st: '14:20', et: 'On time' }] }] },
    { std: '10:03', etd: 'On time', destination: [{ locationName: 'Leeds' }] },
    { std: '10:06', etd: 'Cancelled', isCancelled: true, destination: [{ locationName: 'Cambridge' }], cancelReason: 'This train has been cancelled because of a shortage of train crew' },
    { std: '10:12', etd: 'Delayed', destination: [{ locationName: 'Hull' }] },
  ] }
  it('liest Prognose, Gleis und Grund', () => {
    const [a, b, c, d] = gbUpdates(board, false, near)
    expect(a).toMatchObject({ plan: '2026-12-31T10:00:00.000Z', live: '2026-12-31T10:07:00.000Z', track: '4', reasons: [{ text: 'Weichenstörung', textEn: 'A points failure' }] })
    expect(b.live).toBe(b.plan)
    expect(c).toMatchObject({ cancelled: true, live: undefined, reasons: [{ text: 'Fehlendes Personal' }] })
    expect(d.live).toBeUndefined()
    expect(gbStops(a.service, near)[0]).toMatchObject({ name: 'York', planDep: '2026-12-31T11:52:00.000Z', dep: { at: '2026-12-31T11:58:00.000Z', seen: false } })
  })
  it('lässt unbekannte Gründe stehen und findet das Bahnhofskürzel', () => {
    expect(gbReason('This train has been delayed by a swan on the line')[0].text).toBe('A swan on the line')
    expect(crsFor(51.5308, -0.1238)).toBe('KGX')
    expect(crsFor(48.18, 16.37)).toBeUndefined()
  })
})

describe('Kurztext', () => {
  it('endet an einem Satz und nicht an einer Abkürzung', () => {
    expect(brief('Die Gebirgsbahn verbindet den Kurort St. Moritz mit Tirano. Sie ist sehr schön. Und mehr.', 60)).toBe('Die Gebirgsbahn verbindet den Kurort St. Moritz mit Tirano.')
  })
})

describe('Wagen', () => {
  it('liest belgische Züge mit Sitzplätzen', () => {
    const f = beFormation([{ tractionType: 'HLE', materialSubTypeName: 'HLE18', materialNumber: 1804 }, { tractionType: 'HV', materialSubTypeName: 'M7 BUH', materialNumber: '72061', seatsSecondClass: '140', hasToilets: '1', hasAirco: 1, lengthInMeter: '27' }], 'Eupen')!
    expect(f.coaches[0].type).toBe('locomotive')
    expect(f.coaches[1]).toMatchObject({ classes: [2], seats: { second: 140 }, length: 27, offers: ['toilet', 'air'] })
  })
  it('ordnet finnische Wagen nach ihrer Lage im Zug', () => {
    const f = fiFormation([{ locomotives: [{ location: 1, locomotiveType: 'Sr2' }], wagons: [{ location: 3, salesNumber: 2, catering: true, length: 2640 }, { location: 2, salesNumber: 1, length: 2640 }] }], 'Helsinki')!
    expect(f.coaches.map((c) => c.number ?? c.type)).toEqual(['locomotive', '1', '2'])
    expect(f.coaches[2]).toMatchObject({ type: 'restaurant', length: 26 })
  })
  it('verlinkt vagonWEB mit dem richtigen Fahrplanjahr', () => {
    expect(vagonweb(line('RJX 269', { category: 'RJX', number: '269' }), '2026-12-31')).toContain('zeme=%C3%96BB&kategorie=RJX&cislo=269&nazev=&rok=2027')
    expect(vagonweb(line('RJX 269', { category: 'RJX', number: '269' }), '2026-12-12')).toContain('rok=2026')
    expect(vagonweb(line('RJX 269', { category: 'RJX', number: '269' }), '2026-12-13')).toContain('rok=2027')
  })
})
