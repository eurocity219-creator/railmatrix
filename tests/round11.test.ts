import { describe, expect, it } from 'vitest'
import { detourOf, portionsOf } from '../server/alike.ts'
import { activityPayload } from '../server/apns.ts'
import { report, sumUp } from '../server/crowd.ts'
import { candidates, choose, limitOf, pick, tagsOf } from '../server/ideas.ts'
import { goodSub, look, memoryShelf, news, nextLook, type Post, pushApi, type Watch, watchId } from '../server/push.ts'
import { trainTitle } from '../server/titles.ts'
import { LANDMARKS, passing } from '../shared/landmarks.ts'
import { type LiveCard, liveView } from '../shared/live.ts'
import { berth } from '../shared/names.ts'
import { operatorInfo, OPERATORS } from '../shared/operators.ts'
import { needsSeat, passRule, seatRule } from '../shared/pass.ts'
import { PLACES } from '../shared/places.ts'
import { rolling } from '../shared/rolling.ts'
import { TRAIN_NAMES, trainNames } from '../shared/trainnames.ts'
import type { BoardRow, Call, Line, Reach, TripLeg } from '../shared/types.ts'
import { zonesOf } from '../shared/zones.ts'

const T0 = Date.parse('2027-01-10T10:00:00Z')
const iso = (min: number) => new Date(T0 + min * 60_000).toISOString()
const line = (name: string, x: Partial<Line> = {}): Line => ({ name, category: name.split(' ')[0], number: name.split(' ')[1], mode: 'longdistance', ...x }) as Line
const row = (id: string, name: string, min: number, path: [string, number][], x: Partial<BoardRow> = {}): BoardRow =>
  ({ tripId: id, line: line(name), direction: path.at(-1)![0], at: { plan: iso(min) }, tz: 'Europe/Vienna', live: true, cancelled: false, path: path.map(([n, m]) => ({ n, t: iso(m) })), ...x }) as BoardRow

describe('Richtiger Zug', () => {
  // Wien Meidling: beide nach Salzburg, einer über Linz, einer über Graz und Villach
  const slow = row('s', 'IC 690', 0, [['Bruck an der Mur', 90], ['Graz Hbf', 150], ['Klagenfurt Hbf', 240], ['Villach Hbf', 265], ['Salzburg Hbf', 420]], { track: '7' })
  const fast = row('f', 'RJX 566', 25, [['St. Pölten Hbf', 48], ['Linz Hbf', 100], ['Salzburg Hbf', 165]], { track: '8' })
  it('warnt vor dem Umweg und nennt den schnelleren', () => {
    const d = detourOf(slow, [slow, fast])!
    expect(d.longer).toBe(255)
    expect(d.faster).toMatchObject({ name: 'RJX 566', track: '8' })
    expect(d.via.join()).toMatch(/Villach|Graz|Klagenfurt/)
    expect(detourOf(fast, [slow, fast])).toBeUndefined()
  })
  it('gilt nur für das eigene Ziel', () => expect(detourOf(slow, [slow, fast], 'Villach Hbf')).toBeUndefined())
  it('erkennt Zugteile an Nummer und Minute', () => {
    const a = row('a', 'EC 143', 0, [['Budapest-Keleti', 160], ['Debrecen', 330], ['Satu Mare', 420], ['Baia Mare', 480]])
    const b = row('b', 'EC 143', 0, [['Budapest-Keleti', 160], ['Debrecen', 330], ['Nyíregyháza', 360], ['Chop', 420]])
    const p = portionsOf(a, [a, b])!
    expect(p.map((x) => x.to)).toEqual(['Baia Mare', 'Chop'])
    expect(p[0].splitAt).toBe('Debrecen')
    const short = row('c', 'EC 143', 0, [['Budapest-Keleti', 160], ['Debrecen', 330]])
    expect(portionsOf(a, [a, short])).toBeUndefined()
    // Zwei Nummern, ein Gleis: gekuppelt, einer endet früher
    const zrh = row('z', 'RJX 162', 0, [['Linz Hbf', 75], ['Innsbruck Hbf', 250], ['Zürich HB', 470]], { track: '5' })
    const ibk = row('i', 'RJX 562', 0, [['Linz Hbf', 75], ['Innsbruck Hbf', 250]], { track: '5' })
    expect(portionsOf(zrh, [zrh, ibk])!.map((x) => [x.to, x.splitAt])).toEqual([['Zürich HB', 'Innsbruck Hbf'], ['Innsbruck Hbf', 'Innsbruck Hbf']])
    expect(portionsOf(ibk, [zrh, { ...ibk, tripId: 'i2', track: '6' }])).toBeDefined()
  })
})

const stop = (name: string, lon: number, arr?: number, dep?: number, x: Partial<Call> = {}): Call => ({ id: name, name, lat: 48, lon, tz: 'Europe/Vienna', cancelled: false, ...(arr !== undefined ? { arr: { plan: iso(arr) } } : {}), ...(dep !== undefined ? { dep: { plan: iso(dep) } } : {}), ...x }) as Call
const leg = (calls: Call[], x: Partial<TripLeg> = {}): TripLeg => ({ type: 'trip', tripId: '20270110_x', line: line('RJ 1'), calls, live: true, cancelled: false, notices: [], ...x }) as TripLeg
describe('Gleis und Sektor', () => {
  it('trennt den Sektor vom Gleis', () => {
    expect(berth('8A-B')).toEqual({ track: '8', sector: 'A–B' }); expect(berth('12 C-F')).toEqual({ track: '12', sector: 'C–F' })
    expect(berth('21A')).toEqual({ track: '21A' }); expect(berth('1a')).toEqual({ track: '1a' }); expect(berth('Voie 3')).toEqual({ track: 'Voie 3' }); expect(berth(undefined)).toEqual({ track: undefined })
  })
  it('schreibt mehrere Namen lesbar', () => expect(trainTitle({ routeLongName: 'EC AVALA/BARTÓK BÉLA', tripId: '20261231_08:39_hu-x' })).toBe('Avala / Bartók Béla'))
})
describe('Live-Ansicht', () => {
  const l = leg([stop('A', 10, undefined, 0), stop('B', 11, 60, 65), stop('C', 13, 185)])
  it('kennt jede Phase', () => {
    const at = (m: number) => liveView(l, T0 + m * 60_000)
    expect(at(-120).phase).toBe('later'); expect(at(-30).phase).toBe('soon'); expect(at(-5).phase).toBe('board')
    expect(at(30).phase).toBe('ride'); expect(at(62).phase).toBe('halt'); expect(at(190).phase).toBe('done')
    expect(liveView({ ...l, cancelled: true }, T0).phase).toBe('cancelled')
  })
  it('rechnet Kilometer, Fortschritt und Restzeit', () => {
    const v = liveView(l, T0 + 30 * 60_000)
    expect(v.km).toBeGreaterThan(215); expect(v.km).toBeLessThan(230)
    expect(v.progress).toBeCloseTo(1 / 6, 1)
    expect([v.gone, v.toArr, v.stopsLeft]).toEqual([30, 155, 2])
    expect(v.next?.name).toBe('B')
  })
  it('beginnt dort, wo der Zug heute wirklich losfährt', () => {
    const late = leg([stop('Kiel', 9, undefined, -30, { cancelled: true }), ...l.calls])
    expect(liveView(late, T0 - 60_000).from.name).toBe('A')
    expect(liveView(late, T0 - 60_000, 'Kiel').phase).toBe('cancelled')
  })
  it('zählt erst ab dem eigenen Einstieg', () => {
    const v = liveView(l, T0 + 125 * 60_000, 'B', 'C')
    expect(v.progress).toBeCloseTo(0.5, 1); expect(v.stops).toEqual([]); expect(v.gone).toBe(60)
  })
})

const card = (x: Partial<LiveCard> = {}): LiveCard => ({ v: 1, id: 'x', train: 'RJX 566', phase: 'soon', from: 'Wien Hbf', to: 'Salzburg Hbf', tzFrom: 'Europe/Vienna', tzTo: 'Europe/Vienna', depPlan: iso(60), dep: iso(60), arrPlan: iso(200), arr: iso(200), track: '8', progress: 0, km: 300, kmDone: 0, live: true, updatedAt: iso(0), ...x })
const w = (x: Partial<Watch> = {}): Watch => ({ v: 1, sub: SUB, lang: 'de', tripId: 'x', ab: 'Wien Hbf', an: 'Salzburg Hbf', name: 'RJX 566', url: '/#/live', last: { phase: 'soon', dep: iso(60), depPlan: iso(60), arr: iso(200), arrPlan: iso(200), track: '8' }, told: [], round: 1, fails: 0, until: iso(500), ...x })
const SUB = { endpoint: 'https://web.push.apple.com/abc', keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) } }
describe('Benachrichtigungen', () => {
  it('meldet Gleiswechsel und neue Abfahrt, sonst nichts', () => {
    expect(news(w(), card(), T0).notes).toEqual([])
    expect(news(w(), card({ track: '12' }), T0).notes[0].title).toBe('Neues Gleis: 12 statt 8')
    expect(news(w(), card({ dep: iso(70) }), T0).notes[0].title).toBe('Neue Abfahrt: 12:10 (+10 min)')
    expect(news(w(), card({ dep: iso(61) }), T0).notes).toEqual([])
    expect(news(w({ lang: 'en' }), card({ phase: 'cancelled' }), T0).notes[0].title).toBe('Your train is cancelled')
  })
  it('sagt Einsteigen und Aussteigen nur einmal', () => {
    const a = news(w(), card({ phase: 'board' }), T0 + 55 * 60_000)
    expect(a.notes.map((n) => n.title)).toEqual(['Jetzt einsteigen: Gleis 8'])
    expect(news(w({ told: a.told }), card({ phase: 'board' }), T0 + 57 * 60_000).notes).toEqual([])
    expect(news(w(), card({ phase: 'ride' }), T0 + 193 * 60_000).notes[0].title).toBe('In 7 min aussteigen: Salzburg Hbf')
  })
  it('schaut öfter hin, je näher die Abfahrt ist', () => {
    const at = (m: number) => nextLook(card(), T0 + (60 - m) * 60_000)!
    expect(at(3000)).toBeGreaterThan(3600); expect(at(120)).toBe(600); expect(at(20)).toBe(120); expect(at(5)).toBe(60)
    expect(nextLook(card({ phase: 'done' }), T0)).toBeUndefined()
  })
  it('schreibt die Karte so, wie ActivityKit sie liest', () => {
    const p = activityPayload(card({ dep: '2001-01-01T00:01:00Z' }), T0, { title: 'Neues Gleis', body: '' }).aps
    expect(p.event).toBe('update'); expect(p['content-state'].card.dep).toBe(60); expect(JSON.stringify(p).length).toBeLessThan(4000)
    expect(activityPayload(card({ phase: 'done' }), T0).aps.event).toBe('end')
  })
  it('nimmt nur echte Zustelldienste an', () => {
    expect(goodSub({ activity: 'ab'.repeat(40) })).toBe(false)
    expect(goodSub(SUB)).toBe(true)
    for (const endpoint of ['https://evil.example/x', 'http://web.push.apple.com/x', 'https://web.push.apple.com.evil.example/x', 'https://web.push.apple.com:8443/x']) expect(goodSub({ ...SUB, endpoint })).toBe(false)
  })
  it('läuft von der Anmeldung bis zum Ende und räumt auf', async () => {
    const s = memoryShelf()
    const queue: [Post, number][] = []
    const sent: string[] = []
    let l = leg([stop('Wien Hbf', 16, undefined, 60, { track: '8' }), stop('Salzburg Hbf', 13, 200)])
    const lookup = async () => l
    const q = async (m: Post, d: number) => void queue.push([m, d])
    const send = async (_: unknown, n: { title: string }) => { sent.push(n.title); return 'ok' as const }
    const r = await pushApi({ op: 'watch', sub: SUB, tripId: l.tripId, ab: 'Wien Hbf', an: 'Salzburg Hbf', name: 'RJ 1', lang: 'de', url: '/#/live?zug=x' }, lookup, q, send, s, T0)
    expect(r.status).toBe(200); expect(r.body.id).toBe(watchId(SUB, l.tripId, 'Wien Hbf')); expect(queue).toHaveLength(1)
    l = leg([stop('Wien Hbf', 16, undefined, 60, { track: '3', planTrack: '8' }), stop('Salzburg Hbf', 13, 200)])
    expect(await look(queue[0][0], lookup, q, send, s, T0 + 10 * 60_000)).toBe('again')
    expect(sent).toEqual(['Benachrichtigungen sind an', 'Neues Gleis: 3 statt 8'])
    expect(await look(queue[0][0], lookup, q, send, s, T0 + 10 * 60_000)).toBe('stale')
    expect(await look(queue[1][0], lookup, q, send, s, T0 + 210 * 60_000)).toBe('done')
    expect(await s.read(`push/w/${r.body.id}.json`)).toBeUndefined()
    // Fremde Geräte können nichts abbestellen
    await pushApi({ op: 'watch', sub: SUB, tripId: l.tripId, ab: 'Wien Hbf', an: 'Salzburg Hbf', name: 'RJ 1', url: '/#/live?zug=x' }, lookup, q, send, s, T0)
    expect((await pushApi({ op: 'stop', id: r.body.id, sub: { ...SUB, keys: { ...SUB.keys, auth: 'b'.repeat(22) } } }, lookup, q, send, s)).status).toBe(404)
    expect((await pushApi({ op: 'stop', id: r.body.id, sub: SUB }, lookup, q, send, s)).status).toBe(200)
  })
})

describe('Ideen', () => {
  const reachOf = (xs: [string, number, number][]): Reach => ({ at: '50.836,4.336', limit: 480, time: iso(0), spots: xs.map(([id, minutes, trains]) => { const p = PLACES.find((q) => q.id === id)!; return { name: p.name, lat: p.at[0], lon: p.at[1], minutes, trains } }) }) as unknown as Reach
  it('findet Lille zwischen Brüssel und Paris', () => {
    const out = reachOf([['lille', 38, 1], ['paris', 85, 1], ['leuven', 25, 1], ['gent', 30, 1], ['amsterdam', 115, 1]].filter(([id]) => PLACES.some((p) => p.id === id)) as [string, number, number][])
    const back = reachOf([['lille', 62, 1], ['leuven', 120, 1]])
    const paris = PLACES.find((p) => p.id === 'paris')!
    const list = candidates({ at: '50.8357,4.3365', name: 'Bruxelles-Midi', minutes: 300, time: iso(0), lang: 'de', pass: true, to: { at: paris.at.join(), name: 'Paris' } }, out, back)
    expect(list.map((c) => c.p.id)).toEqual(['lille'])
    expect(list[0]).toMatchObject({ minutes: 38, onward: 62, extra: 15 })
  })
  it('versteht Wünsche in einigen Sprachen', () => {
    expect(tagsOf('ans Meer und gut essen')).toEqual(expect.arrayContaining(['sea', 'food']))
    expect(tagsOf('somewhere with a castle')).toContain('castle')
    expect(limitOf('höchstens drei Stunden')).toBe(180); expect(limitOf('max 90 min')).toBe(90); expect(limitOf('egal')).toBeUndefined()
  })
  it('lässt die KI nichts erfinden', async () => {
    const list = pick(candidates({ at: '48.185,16.377', name: 'Wien', minutes: 200, time: iso(0), lang: 'de' }, reachOf([['salzburg', 145, 1], ['graz', 155, 1], ['linz', 75, 1]])))
    const q = { at: '', name: 'Wien', minutes: 200, time: '', lang: 'de' }
    const r = await choose(q, list, async () => 'Hier: {"say":"Los","picks":[{"id":"atlantis","why":"Unterwasser"},{"id":"graz","why":"Schloßberg"}]}')
    expect(r.picks).toEqual([{ id: 'graz', why: 'Schloßberg' }])
    await expect(choose(q, list, async () => '{"picks":[]}')).rejects.toThrow()
  })
  it('hat saubere Orte', () => {
    expect(new Set(PLACES.map((p) => p.id)).size).toBe(PLACES.length)
    for (const p of PLACES) { expect(p.at[0], p.id).toBeGreaterThan(34); expect(p.at[0], p.id).toBeLessThan(71); expect(p.at[1], p.id).toBeGreaterThan(-11); expect(p.at[1], p.id).toBeLessThan(42); expect(p.tags.length, p.id).toBeGreaterThan(0) }
  })
})

describe('Fakten zu Zug und Bahn', () => {
  it('kennt die Bahnen aus der Wunschliste', () => {
    const op = (operator: string, name: string, mode = 'highspeed') => operatorInfo({ operator, name, category: name.split(' ')[0], mode } as Line)?.id
    expect(op('Eurostar', 'EST 9012')).toBe('eurostar'); expect(op('Thalys', 'THA 9301')).toBe('eurostar'); expect(op('iryo', 'IRYO 6011')).toBe('iryo')
    expect(op('WESTbahn', 'WB 920', 'longdistance')).toBe('westbahn'); expect(op('PKP Intercity', 'EIP 1300')).toBe('pkp-eip')
    for (const o of OPERATORS) { expect(o.site, o.id).toMatch(/^https:\/\//); if (o.bag) expect(o.source, o.id).toBeDefined() }
  })
  it('trennt sichere Regeln von üblichen', () => {
    expect(seatRule({ line: line('EIP 1300', { operator: 'PKP Intercity', mode: 'highspeed' }) })).toEqual({ rule: 'must', sure: true })
    expect(seatRule({ line: line('TGV 9576', { operator: 'SNCF', mode: 'highspeed' }) })).toEqual({ rule: 'must', sure: false })
    expect(needsSeat({ line: line('RJ 73', { operator: 'ÖBB' }) })).toBe(false)
    expect(passRule({ line: line('OUIGO 7800', { operator: 'OUIGO', mode: 'highspeed' }) })).toBe('no')
  })
  it('erklärt Zugnamen auch ohne Akzente und zu zweit', () => {
    expect(trainNames('KALMAN IMRE')[0].name).toBe('Kálmán Imre')
    expect(trainNames('TISZA - SZAMOS').map((n) => n.name)).toEqual(['Tisza', 'Szamos'])
    expect(trainNames('Drava')[0].de).toMatch(/Drau/)
    expect(trainTitle({ routeLongName: 'EC SZAMOS', tripId: '20261231_08:39_hu-x' })?.toLowerCase()).toBe('szamos')
    for (const n of TRAIN_NAMES) expect([n.de.length > 8, n.en.length > 8], n.name).toEqual([true, true])
  })
  it('zeigt Höhepunkte nur, wo der Zug vorbeifährt', () => {
    expect(new Set(LANDMARKS.map((m) => m.id)).size).toBe(LANDMARKS.length)
    const melk = LANDMARKS.find((m) => m.id === 'melk')!
    const path: [number, number][] = [[melk.a[0] - 0.2, melk.a[1]], [melk.a[0] + 0.2, melk.a[1]]]
    expect(passing(path).map((x) => x.mark.id)).toContain('melk')
    expect(passing(path.map(([x, y]) => [x, y + 0.1])).map((x) => x.mark.id)).not.toContain('melk')
  })
})

describe('Meldungen aus dem Zug', () => {
  const now = Date.now()
  const today = new Date(now).toISOString().slice(0, 10).replace(/-/g, '')
  it('fasst zusammen und vergisst Altes', () => {
    const at = (h: number) => new Date(now - h * 3600_000).toISOString()
    const c = sumUp([{ level: 1, at: at(9) }, { level: 3, coach: '21', sector: 'A', to: 'Villach Hbf', at: at(0.2) }, { level: 3, coach: '21', sector: 'A', at: at(0.1) }, { level: 1, coach: '27', at: at(0) }], now)
    expect(c.count).toBe(3)
    expect(c.coaches).toEqual([{ coach: '21', level: 3, sector: 'A', to: 'Villach Hbf', n: 2 }, { coach: '27', level: 1, sector: undefined, to: undefined, n: 1 }])
  })
  it('nimmt nur brauchbare Meldungen an', async () => {
    const s = memoryShelf()
    expect((await report({ trip: `${today}_abc`, level: 2 }, s, now)).status).toBe(200)
    expect((await report({ trip: `${today}_abc` }, s, now)).status).toBe(400)
    expect((await report({ trip: '20200101_abc', level: 2 }, s, now)).status).toBe(400)
    const r = await report({ trip: `${today}_abc`, level: 9, coach: '21', to: '<script>alert(1)</script>', sector: 'B' }, s, now)
    expect(r.body).toMatchObject({ count: 2, coaches: [{ coach: '21', sector: 'B', to: undefined }] })
  })
})

describe('Ruhezone und Familienbereich', () => {
  const leg = (name: string, operator: string, stops: [string, string][], x: Partial<Line> = {}) => ({ line: line(name, { operator, ...x }), calls: stops.map(([n, country]) => ({ name: n, country })) })
  const west: [string, string][] = [['Wien Hbf', 'AT'], ['Salzburg Hbf', 'AT']]
  it('nennt beim Railjet die Wagen von oebb.at', () => {
    const r = zonesOf(leg('RJX 162', 'ÖBB', west))
    expect(r.quiet!.where.de).toMatch(/23 oder 33[\s\S]*27 oder 37/)
    expect(r.family!.where.de).toMatch(/21 oder 31/)
    expect(r.loud!.link).toBe('https://railnet.oebb.at')
  })
  it('nennt keine Wagen, wo ein anderer Railjet fährt', () => {
    for (const stops of [[['München Hbf', 'DE'], ['Innsbruck Hbf', 'AT'], ['Verona Porta Nuova', 'IT']], [['Praha hl.n.', 'CZ'], ['Wien Hbf', 'AT']]] as [string, string][][]) {
      expect(zonesOf(leg('RJ 85', 'ÖBB', stops)).quiet!.where.de).not.toMatch(/\d\d/)
    }
  })
  it('kennt den ICE auch, wenn ihn die ÖBB fährt, und erfindet nichts', () => {
    expect(zonesOf(leg('ICE 21', 'ÖBB', west)).quiet!.source.name).toMatch(/^DB/)
    for (const [n, o] of [['S 3', 'ÖBB'], ['REX 1', 'ÖBB'], ['WB 900', 'WESTbahn'], ['IR 36', 'SBB']]) {
      const r = zonesOf(leg(n, o, west, n === 'S 3' ? { mode: 'suburban' } : n === 'REX 1' ? { mode: 'regional' } : {}))
      expect([r.quiet, r.family], n).toEqual([undefined, undefined])
    }
  })
  it('erkennt den Railjet auch unter fremder Bahn und das fehlende Oberdeck', () => {
    expect(zonesOf(leg('RJX 367', 'SBB', [['Zürich HB', 'CH'], ['Feldkirch', 'AT']])).quiet!.where.de).toMatch(/23 oder 33/)
    expect(zonesOf(leg('IC 5', 'SBB', [['Zürich HB', 'CH']])).family).toBeUndefined()
    expect(zonesOf(leg('IC 1', 'SBB', [['Zürich HB', 'CH']])).family).toBeDefined()
  })
  it('stellt die Wagen von heute voran, aber nie einen Plan', () => {
    const f = { station: 'Bern', src: 'ch' as const, coaches: [{ number: '3', type: 'standard', classes: [2], offers: ['family'] }, { number: '9', type: 'standard', classes: [1], offers: ['quiet'], closed: true }] }
    expect(zonesOf(leg('IC 8', 'SBB', [['Bern', 'CH']]), f).today).toEqual({ quiet: [], family: ['3'] })
    expect(zonesOf(leg('IC 8', 'SBB', [['Bern', 'CH']]), { ...f, planned: true }).today.family).toEqual([])
  })
  it('liest den Familienwagen der SBB aus der Art des Wagens', () => {
    const f = { station: 'St. Gallen', src: 'ch' as const, coaches: [{ number: '18', type: 'family', classes: [2], offers: ['stroller'] }, { number: '8', type: 'family', classes: [2], offers: [] }, { number: '7', type: 'coach', classes: [2], offers: ['bicycle'] }] }
    expect(zonesOf(leg('IC 1', 'SBB', [['St. Gallen', 'CH']]), f).today.family).toEqual(['8', '18'])
  })
  it('zeigt in der üblichen Reihung dieselben Wagen', () => {
    const r = rolling(line('RJX 162', { operator: 'ÖBB' }), 'AT')!.coaches!.filter((c) => c.type !== 'locomotive')
    expect(r.flatMap((c, i) => (c.offers.includes('quiet') ? [21 + i] : []))).toEqual([23, 27])
    expect(r.flatMap((c, i) => (c.offers.includes('family') ? [21 + i] : []))).toEqual([21])
  })
})
