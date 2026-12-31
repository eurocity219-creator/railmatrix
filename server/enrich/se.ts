/**
 * Schweden über die offene Schnittstelle von Trafikverket (CC0). Kostenlos, braucht aber einen Schlüssel: TRAFIKVERKET_KEY.
 * Nennt für jeden Halt Ist-Zeit, Prognose, Gleis und den Grund einer Abweichung.
 */
import type { Reason } from '../../shared/types.ts'
import { load } from '../http.ts'
import { iso } from '../time.ts'
import { focusCall } from './de.ts'
import { type BoardUpdate, digits, report, type Source, type StopUpdate } from './types.ts'

const API = 'https://api.trafikinfo.trafikverket.se/v2/data.json'
interface Station { LocationSignature: string; AdvertisedLocationName: string; Geometry?: { WGS84?: string } }
interface Remark { Code?: string; Description?: string }
export interface SeRow {
  ActivityType: 'Ankomst' | 'Avgang'; AdvertisedTimeAtLocation: string; EstimatedTimeAtLocation?: string; TimeAtLocation?: string
  AdvertisedTrainIdent: string; LocationSignature: string; TrackAtLocation?: string; Canceled?: boolean; Deviation?: Remark[]
}
const esc = (s: string) => s.replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`)
const eq = (name: string, value: string) => `<EQ name="${name}" value="${esc(value)}" />`
async function ask<R>(type: string, version: string, filter: string, include: string[], ttl: number, order = ''): Promise<R[]> {
  const body = `<REQUEST><LOGIN authenticationkey="${esc(process.env.TRAFIKVERKET_KEY!)}" /><QUERY objecttype="${type}" schemaversion="${version}"${order ? ` orderby="${order}"` : ''} limit="4000"><FILTER>${filter}</FILTER>${include.map((i) => `<INCLUDE>${i}</INCLUDE>`).join('')}</QUERY></REQUEST>`
  const r = await load<{ RESPONSE?: { RESULT?: Record<string, R[]>[] } }>(API, { ttl, timeout: 8000, body, headers: { 'Content-Type': 'text/xml' } })
  return r.RESPONSE?.RESULT?.[0]?.[type] ?? []
}
const FIELDS = ['ActivityType', 'AdvertisedTimeAtLocation', 'EstimatedTimeAtLocation', 'TimeAtLocation', 'AdvertisedTrainIdent', 'LocationSignature', 'TrackAtLocation', 'Canceled', 'Deviation']
const names = () => ask<Station>('TrainStation', '1.4', eq('Advertised', 'true'), ['LocationSignature', 'AdvertisedLocationName', 'Geometry.WGS84'], 86_400)

export function signature(list: Station[], lat: number, lon: number): string | undefined {
  let best: string | undefined
  let gap = 0.9
  for (const s of list) {
    const m = s.Geometry?.WGS84?.match(/POINT \(([\d.]+) ([\d.]+)\)/)
    if (!m) continue
    const d = Math.hypot((+m[2] - lat) * 111.2, (+m[1] - lon) * 111.2 * Math.cos((lat * Math.PI) / 180))
    if (d < gap) {
      gap = d
      best = s.LocationSignature
    }
  }
  return best
}

/** Die häufigsten Abweichungen auf Deutsch und Englisch */
const WHY: [RegExp, string, string][] = [
  [/signalfel/i, 'Signalstörung', 'Signal failure'], [/växelfel/i, 'Weichenstörung', 'Points failure'], [/kontaktledning/i, 'Schaden an der Oberleitung', 'Overhead line damage'], [/strömavbrott|elfel/i, 'Stromausfall', 'Power failure'], [/spårfel|rälsbrott|spårledningsfel/i, 'Schaden am Gleis', 'Track fault'],
  [/personalbrist|brist på personal/i, 'Fehlendes Personal', 'Staff shortage'], [/fordonsfel|tekniskt fel på (tåg|fordon)|tågfel/i, 'Störung am Zug', 'Train fault'], [/försenat (från|tåg)|sent (från|ankommande)|väntar på|väntan på/i, 'Verspätung eines anderen Zuges', 'Another train running late'], [/köbildning|tågkö|mötande tåg|förbigång/i, 'Dichter Zugverkehr', 'Congestion'],
  [/banarbete|spårarbete|underhållsarbete/i, 'Bauarbeiten', 'Engineering works'], [/snö|halka|ishinder|vinterväder/i, 'Schnee und Eis', 'Snow and ice'], [/storm|blåst|nedfallet träd|träd över/i, 'Sturmschaden', 'Storm damage'], [/obehöriga/i, 'Unbefugte Personen auf der Strecke', 'Trespassers on the line'], [/olycka|personpåkörning/i, 'Unfall', 'Accident'], [/djur|vilt/i, 'Tiere auf der Strecke', 'Animals on the line'], [/polis|räddningstjänst/i, 'Einsatz von Polizei oder Rettung', 'Police or rescue operation'], [/strejk/i, 'Streik', 'Strike'],
]
/** Hinweise wie "Spårändrat" oder "Buss ersätter" sind Folgen und keine Gründe. */
const PLAIN = /^(inställt|spårändrat|prel\.? tid|försenad|ny tid|stannar även|passar|kort tåg|resande|buss ersätter|ersättningsbuss)/i
export function seReasons(list?: Remark[]): Reason[] {
  return (list ?? []).flatMap((d): Reason[] => {
    const s = d.Description?.trim()
    if (!s || PLAIN.test(s)) return []
    const hit = WHY.find(([r]) => r.test(s))
    return [{ text: hit?.[1] ?? s, textEn: hit?.[2] ?? s, src: 'se', kind: hit ? 'delay' : 'info' }]
  })
}
const at = (r: SeRow) => (r.TimeAtLocation ? { at: iso(Date.parse(r.TimeAtLocation)), seen: true } : r.EstimatedTimeAtLocation ? { at: iso(Date.parse(r.EstimatedTimeAtLocation)), seen: false } : undefined)
export function seStops(rows: SeRow[]): StopUpdate[] {
  const out: (StopUpdate & { name: string })[] = []
  for (const r of rows) {
    const plan = iso(Date.parse(r.AdvertisedTimeAtLocation))
    let s = out.at(-1)
    if (s?.name !== r.LocationSignature) out.push((s = { name: r.LocationSignature }))
    if (r.ActivityType === 'Ankomst') Object.assign(s!, { planArr: plan, arr: at(r), arrCancelled: r.Canceled || undefined })
    else Object.assign(s!, { planDep: plan, dep: at(r), depCancelled: r.Canceled || undefined })
    if (r.TrackAtLocation) s!.track = r.TrackAtLocation
  }
  // Das Kürzel des Bahnhofs hilft beim Zuordnen nicht, die Planzeit genügt
  return out.map(({ name: _, ...s }) => s)
}

export const sweden: Source = {
  id: 'se',
  countries: ['SE'],
  enabled: () => !!process.env.TRAFIKVERKET_KEY,
  async trip(trip, now) {
    const number = digits(trip.line.number)
    const f = focusCall(trip.calls, now, ['SE'])
    if (!number || !f) return undefined
    const first = Date.parse((trip.calls[0].dep ?? trip.calls[0].arr)!.plan)
    const last = Date.parse((trip.calls.at(-1)!.arr ?? trip.calls.at(-1)!.dep)!.plan)
    const rows = await ask<SeRow>('TrainAnnouncement', '1.9', `<AND>${eq('Advertised', 'true')}${eq('AdvertisedTrainIdent', number)}<GTE name="AdvertisedTimeAtLocation" value="${iso(first - 60_000)}" /><LTE name="AdvertisedTimeAtLocation" value="${iso(last + 60_000)}" /></AND>`, FIELDS, 20, 'AdvertisedTimeAtLocation')
    if (!rows.length) return { report: report('se', 'nomatch') }
    const next = rows.find((r) => !r.TimeAtLocation)
    const m = next && at(next)
    const seen = new Set<string>()
    return {
      report: report('se', 'ok', { delay: m ? Math.round((Date.parse(m.at) - Date.parse(next.AdvertisedTimeAtLocation)) / 60_000) : undefined, cancelled: rows.every((r) => r.Canceled) || undefined }),
      updates: seStops(rows), cancelled: rows.every((r) => r.Canceled),
      reasons: rows.flatMap((r) => seReasons(r.Deviation)).filter((r) => !seen.has(r.text) && !!seen.add(r.text)),
    }
  },
  async board(station, rows, arrivals, now) {
    const first = rows[0] ? Date.parse(rows[0].at.plan) : now
    if (Math.abs(first - now) > 6 * 3600_000) return undefined
    const sig = signature(await names(), station.lat, station.lon)
    if (!sig) return undefined
    const list = await ask<SeRow>('TrainAnnouncement', '1.9', `<AND>${eq('Advertised', 'true')}${eq('ActivityType', arrivals ? 'Ankomst' : 'Avgang')}${eq('LocationSignature', sig)}<GTE name="AdvertisedTimeAtLocation" value="${iso(first - 45 * 60_000)}" /><LTE name="AdvertisedTimeAtLocation" value="${iso(first + 4 * 3600_000)}" /></AND>`, FIELDS, 25, 'AdvertisedTimeAtLocation')
    return {
      report: report('se', 'ok', { at: station.name }),
      updates: list.map((r): BoardUpdate => ({ number: digits(r.AdvertisedTrainIdent), plan: iso(Date.parse(r.AdvertisedTimeAtLocation)), live: at(r)?.at, track: r.TrackAtLocation, cancelled: r.Canceled, reasons: seReasons(r.Deviation) })),
    }
  },
  async ping() {
    await names()
  },
}
