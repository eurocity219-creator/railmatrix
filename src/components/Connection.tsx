/** Eine Verbindung auf einen Blick: wann weg, wann da, welche Züge. Aufgebaut wie die Flugkarte einer Airline, gefärbt wie am Bahnsteig. */
import { Fragment, useMemo, useSyncExternalStore } from 'react'
import { needsSeat, outsidePass } from '../../shared/pass.ts'
import type { Call, Journey, Moment, TripLeg } from '../../shared/types.ts'
import { best, changes, clock, dayDiff, late, shortName, span, transfer } from '../lib/format.ts'
import { type T, useT } from '../lib/i18n.ts'
import { settings } from '../lib/store.ts'
import { Icon } from './icons.tsx'
import { Track, TrainName } from './ui.tsx'

const RAIL = ['highspeed', 'longdistance', 'night', 'regionalfast', 'regional', 'suburban']
const tripsOf = (j: Journey) => j.legs.filter((l): l is TripLeg => l.type === 'trip')

/** Der Weg als Linie: jeder Zug ein Stück in seiner Farbe, jeder Umstieg ein Punkt. Lange Züge bekommen mehr Platz, aber kein Stück verschwindet. */
export function Way({ trips }: { trips: TripLeg[] }) {
  return (
    <span className="way" aria-hidden="true">
      {trips.map((l, i) => {
        const min = (Date.parse(best(l.calls.at(-1)!.arr!)) - Date.parse(best(l.calls[0].dep!))) / 60_000
        return <Fragment key={i}>{i && !l.stay ? <b /> : null}<i className={`mode-${l.line.mode}${l.cancelled ? ' is-cancelled' : ''}`} style={{ flexGrow: Math.max(20, min) }} /></Fragment>
      })}
    </span>
  )
}

/** Groß die Zeit, die auf der Fahrkarte steht. Darunter in Farbe, was heute gilt. */
function End({ c, m, side, gone, live, days, t }: { c?: Call; m: Moment; side: 'from' | 'to'; gone?: boolean; live: boolean; days?: number; t: T }) {
  const l = gone ? undefined : late(m)
  return (
    <span className={`cx-end is-${side}${gone ? ' is-gone' : ''}`}>
      <span className="cx-time">{clock(m.plan, c?.tz)}{days ? <sup title={t('tomorrow', { n: days })}>+{days}</sup> : null}</span>
      {gone ? <span className="cx-state is-bad">{t('cancelled')}</span>
        : l === undefined || !live ? <span className="cx-state">{t('byPlan')}</span>
          : Math.abs(l) >= 1 ? <span className={`cx-state ${l >= 1 ? 'is-bad' : 'is-good'}`}><b>{clock(best(m), c?.tz)}</b><span className="visually-hidden"> {t(l >= 1 ? 'lateBy' : 'earlyBy', { n: Math.abs(l) })}</span></span>
            : <span className="cx-state is-good">{t('onTime')}</span>}
    </span>
  )
}

export interface Trouble { level: 'bad' | 'warn'; text: string }
/** Was an dieser Verbindung gerade nicht stimmt, das Wichtigste zuerst. */
export function trouble(j: Journey, t: T): Trouble | undefined {
  const trips = j.legs.filter((l): l is TripLeg => l.type === 'trip')
  const gone = trips.find((l) => l.cancelled || l.calls[0].cancelled || l.calls[0].depCancelled || l.calls.at(-1)!.cancelled || l.calls.at(-1)!.arrCancelled)
  if (gone) return { level: 'bad', text: `${gone.line.name} ${t('cancelled')}` }
  let tight: Trouble | undefined
  for (let i = 0; i < j.legs.length; i++) {
    const a = j.legs[i]
    if (a.type !== 'trip') continue
    const mid = j.legs[i + 1]
    const b = mid?.type === 'walk' ? j.legs[i + 2] : mid
    if (b?.type !== 'trip' || b.stay) continue
    const x = transfer(a, b, mid?.type === 'walk' ? mid.minutes : 0)
    const where = b.calls[0].name
    if (x.state === 'missed') return { level: 'bad', text: `${t('missed')}: ${where}` }
    if (x.state === 'tight') tight ??= { level: 'warn', text: `${t('tight')}: ${t('changeTime', { n: x.minutes })}, ${where}` }
  }
  return tight
}

export type Award = 'first' | 'fastest' | 'fewest'
/** Wer ist zuerst da, wer fährt am kürzesten, wer steigt am wenigsten um? Kaputte Verbindungen gewinnen nichts. */
export function awards(list: Journey[], t: T): Map<Journey, Award[]> {
  const ok = list.filter((j) => trouble(j, t)?.level !== 'bad' && Date.parse(best(j.dep)) > Date.now() - 60_000)
  const out = new Map<Journey, Award[]>()
  if (ok.length < 3) return out
  const win = (a: Award, value: (j: Journey) => number) => {
    const low = Math.min(...ok.map(value))
    const hits = ok.filter((j) => value(j) === low)
    // Sind viele gleich gut, sagt das Schild nichts
    if (low < Infinity && hits.length <= Math.max(1, ok.length / 4)) for (const j of hits) out.set(j, [...(out.get(j) ?? []), a])
  }
  // Ein direkter Zug, der doppelt so lange braucht, ist kein Gewinn
  const quick = Math.min(...ok.map((j) => j.minutes))
  win('first', (j) => Date.parse(best(j.arr)))
  win('fastest', (j) => j.minutes)
  win('fewest', (j) => (j.minutes <= quick * 1.5 ? j.transfers : Infinity))
  return out
}

const callGone = (c?: Call, side?: 'dep' | 'arr') => !!c && (c.cancelled || (side === 'dep' ? c.depCancelled : c.arrCancelled))

export function ConnectionCard({ j, to, active, won, names, onOpen }: { j: Journey; to: string; active?: boolean; won?: Award[]; /** Gesuchte Orte, falls die Reise mit einem Fußweg beginnt oder endet */ names?: { from?: string; to?: string }; onOpen(): void }) {
  const t = useT()
  const trips = useMemo(() => tripsOf(j), [j])
  const first = trips[0]
  const last = trips.at(-1)
  const from = first?.calls[0]
  const end = last?.calls.at(-1)
  const board = trips.find((x) => RAIL.includes(x.line.mode)) ?? first
  const issue = trouble(j, t)
  const days = dayDiff(best(j.dep), best(j.arr), from?.tz, end?.tz)
  const { pass } = useSyncExternalStore(settings.subscribe, settings.get)
  const seats = pass ? trips.filter(needsSeat).length : 0
  const foreign = pass ? trips.find((x) => outsidePass(x.line)) : undefined
  // Ein langer Fußweg am Anfang gehört dazu, sonst wartet man am falschen Ort
  const walk = (l?: Journey['legs'][number]) => (l?.type === 'walk' && l.minutes >= 1 ? l.minutes : 0)
  const w0 = walk(j.legs[0])
  const w1 = walk(j.legs.at(-1))
  const track = board?.calls[0]
  return (
    <li className={`cx${issue?.level === 'bad' ? ' is-broken' : ''}`}>
      <a href={to} onClick={onOpen} aria-current={active ? 'true' : undefined} data-ticket={j.id}>
        <span className="cx-main">
          <End c={from} m={j.dep} side="from" gone={first?.cancelled || callGone(from, 'dep')} live={!!first?.live} t={t} />
          <span className="cx-way"><b>{span(j.minutes, t)}</b><Way trips={trips} /><span>{changes(j.transfers, t)}</span></span>
          <End c={end} m={j.arr} side="to" gone={last?.cancelled || callGone(end, 'arr')} live={!!last?.live} days={days > 0 ? days : undefined} t={t} />
        </span>
        <span className="cx-places"><span>{shortName((w0 ? names?.from : undefined) ?? from?.name ?? '')}</span><span>{shortName((w1 ? names?.to : undefined) ?? end?.name ?? '')}</span></span>
        <span className="cx-trains">
          <span className="cx-names">
            {w0 ? <span className="cx-walk"><Icon name="walk" size={17} />{t('minutesShort', { n: w0 })}</span> : null}
            {trips.map((x, i) => <Fragment key={i}>{i || w0 ? <Icon name="next" size={13} /> : null}<TrainName line={x.line} cancelled={x.cancelled} /></Fragment>)}
            {trips.length === 1 && !w0 ? <span className="cx-dir">{t('direction', { s: shortName(first.destination?.name ?? first.headsign ?? '') })}</span> : null}
          </span>
          {track && (track.track || track.planTrack) ? <span className="cx-track"><small>{t('track')}</small><Track now={track.track} plan={track.planTrack} /></span> : null}
        </span>
        {issue || won?.length || foreign || seats ? (
          <span className="cx-notes">
            {won?.map((a) => <span key={a} className="award">{t(a)}</span>)}
            {issue ? <span className={`issue is-${issue.level}`}><Icon name="warn" size={16} />{issue.text}</span> : null}
            {foreign ? <span className="issue is-bad">{foreign.line.name}: {t('notInPass')}</span> : seats ? <span className="issue is-plan"><Icon name="seat" size={16} />{t(seats === 1 ? 'seats1' : 'seatsN', { n: seats })}</span> : null}
          </span>
        ) : null}
      </a>
    </li>
  )
}
