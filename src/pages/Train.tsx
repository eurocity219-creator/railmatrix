import { useMemo, useSyncExternalStore } from 'react'
import type { Formation, Insight, Notice, Reason, SourceId, SourceReport, Trip, Turnaround } from '../../shared/types.ts'
import { decodePolyline } from '../../server/polyline.ts'
import { needsSeat } from '../../shared/pass.ts'
import { Icon } from '../components/icons.tsx'
import { RailMap, type RouteOnMap } from '../components/RailMap.tsx'
import { Stops } from '../components/Stops.tsx'
import { BackButton, IconButton, Problem, ShareButton, Skeleton, Stale, TrainName, useNow } from '../components/ui.tsx'
import { useApi } from '../lib/api.ts'
import { best, clock, currentDelay, day, late, shortName, span } from '../lib/format.ts'
import { along, type Point, project } from '../lib/geo.ts'
import { type Key, type T, useT } from '../lib/i18n.ts'
import { href, type Route } from '../lib/router.ts'
import { savedTrains, settings } from '../lib/store.ts'

export const SOURCE_NAME: Record<SourceId, string> = {
  transitous: 'Transitous', dbf: 'DBF (DB IRIS)', db: 'Deutsche Bahn', ch: 'opendata.ch', fi: 'Digitraffic', no: 'Entur', be: 'iRail', at: 'Verkehrsauskunft Österreich', own: 'RailMatrix', demo: 'Demo',
}

function position(trip: Trip, now: number, t: T): { text: string; next?: string } {
  const calls = trip.calls.filter((c) => !c.cancelled)
  const first = calls[0]
  if (!first) return { text: t('cancelled') }
  if (first.dep && Date.parse(best(first.dep)) > now) return { text: t('notStarted'), next: `${shortName(first.name)}, ${t('leavesAt', { t: clock(best(first.dep), first.tz) })}` }
  for (const c of calls) {
    if (c.arr && Date.parse(best(c.arr)) > now) return { text: t('underway', { s: shortName(c.name) }), next: t('arrivesAt', { t: clock(best(c.arr), c.tz) }) }
    if (c.dep && Date.parse(best(c.dep)) > now) return { text: t('atStation', { s: shortName(c.name) }), next: t('leavesAt', { t: clock(best(c.dep), c.tz) }) }
  }
  return { text: t('arrived') }
}

export function TrainPage({ route }: { route: Route }) {
  const t = useT()
  const id = route.params.get('id') ?? ''
  const q = useApi<Insight>(id ? 'trip' : null, { id }, 30_000)
  const now = useNow()
  const saved = useSyncExternalStore(savedTrains.subscribe, savedTrains.get)
  const x = q.data
  if (!x)
    return (
      <div className="page"><header className="bar is-ink"><BackButton /><span className="bar-title"><b>{t('route')}</b></span></header>
        {q.error ? <Problem error={q.error} retry={q.reload} /> : <Skeleton rows={9} kind="stops" />}
      </div>
    )
  const { trip } = x
  const delay = currentDelay(trip.calls, now)
  const pos = position(trip, now, t)
  const isSaved = saved.some((s) => s.id === id)
  const toggle = () => savedTrains.set((old) => isSaved ? old.filter((s) => s.id !== id) : [{ id, name: trip.line.name, from: trip.origin?.name ?? '', to: trip.destination?.name ?? '', dep: trip.calls[0].dep?.plan ?? '', demo: trip.demo }, ...old])
  const lead = trip.calls[0]
  return (
    <div className="page train-page">
      <header className="display">
        <div className="display-tools">
          <BackButton />
          <span className="grow" />
          <IconButton icon="save" fill={isSaved} pressed={isSaved} label={t(isSaved ? 'unsave' : 'save')} onClick={toggle} />
          <ShareButton title={`${trip.line.name}, ${trip.destination?.name}`} />
        </div>
        <h1>{trip.line.name}{trip.line.number && !trip.line.name.includes(trip.line.number) ? <small>{trip.line.number}</small> : null}</h1>
        <p className="display-route"><b>{shortName(trip.origin?.name ?? '')}</b><b>{shortName(trip.destination?.name ?? '')}</b></p>
        <div className="display-state">
          <strong className={trip.cancelled ? 'is-bad' : delay === undefined ? 'is-none' : delay >= 1 ? 'is-bad' : 'is-good'}>
            {trip.cancelled ? t('cancelled') : delay === undefined ? t('planOnly') : delay >= 1 ? `+${delay} min` : delay <= -1 ? `${delay} min` : t('onTime')}
          </strong>
          {trip.cancelled ? null : <span>{pos.text}{pos.next ? <small>{pos.next}</small> : null}</span>}
        </div>
      </header>
      <Stale q={q} />
      <div className="train-body">
        <Why x={x} delay={delay} t={t} />
        <section className="block is-route">
          <h2>{t('route')}</h2>
          <p className="block-sub">{lead.dep ? day(lead.dep.plan, t, true) : null}{trip.line.operator ? `, ${trip.line.operator}` : ''}</p>
          <Stops calls={trip.calls} mode={trip.line.mode} from={route.params.get('ab') ?? undefined} to={route.params.get('an') ?? undefined} live={trip.live} />
          <ul className="facts">
            {needsSeat(trip) ? <li><Icon name="info" size={18} />{t('reservationNeeded')}</li> : null}
            {trip.bikes ? <li><Icon name="bike" size={18} />{t('bikesOk')}</li> : null}
            {x.vehicles?.length ? <li><Icon name="train" size={18} />{t('vehicles')}: {x.vehicles.slice(0, 6).join(', ')}</li> : null}
          </ul>
        </section>
        <Circulation x={x} t={t} />
        {x.formation ? <Coaches f={x.formation} t={t} /> : null}
        <TripMap trip={trip} now={now} t={t} />
        <Notices list={trip.notices} t={t} />
        <Sources list={x.sources} t={t} />
      </div>
    </div>
  )
}

function Why({ x, delay, t }: { x: Insight; delay?: number; t: T }) {
  const en = settings.get().lang === 'en'
  const reasons = x.reasons.filter((r) => r.kind !== 'quality')
  const quality = x.reasons.filter((r) => r.kind === 'quality')
  const steps = x.steps
  const bad = x.trip.cancelled || (delay ?? 0) >= 3 || steps.some((s) => s.minutes >= 3)
  if (!bad && !quality.length && !x.knockOn) return null
  const say = (r: Reason) => (en ? r.textEn ?? r.text : r.text)
  const end = late(x.trip.calls.at(-1)!.arr) ?? 0
  return (
    <section className="block is-why">
      {bad ? <h2>{x.trip.cancelled ? t('whyCancelled') : (delay ?? 0) >= 1 ? t('whyLate') : end >= 1 ? t('whyLater', { n: end }) : t('why')}</h2> : null}
      {bad ? (
        reasons.length ? (
          <ul className="reasons">
            {reasons.slice(0, 4).map((r, i) => (
              <li key={r.text} className={i ? 'is-older' : ''}><b>{say(r)}</b><small>{t('reportedBy', { s: SOURCE_NAME[r.src] })}{r.at ? ` ${t('reportedAt', { t: clock(r.at) })}` : ''}</small></li>
            ))}
          </ul>
        ) : <p className="no-reason">{t('noReason')}</p>
      ) : null}
      {x.knockOn ? <p className="knock-on"><Icon name="warn" size={18} />{t('knockOn', { t: clock(x.knockOn.at, x.trip.calls[0].tz), n: x.knockOn.minutes })}</p> : null}
      {steps.length && bad ? (
        <>
          <h3>{t('arose')}</h3>
          <ul className="steps">
            {steps.map((s, i) => (
              <li key={i} className={s.minutes > 0 ? 'is-lost' : 'is-won'}>
                <b>{s.minutes > 0 ? '+' : '−'}{Math.abs(s.minutes)}</b>
                <span>{s.dwell ? (i === 0 && s.from === x.trip.calls[0].name ? t('stepStart', { a: s.from }) : t('stepAt', { a: s.from })) : t('stepBetween', { a: s.from, b: s.to })}</span>
              </li>
            ))}
          </ul>
        </>
      ) : null}
      {quality.length ? <ul className="quality">{quality.map((r) => <li key={r.text}><Icon name="info" size={18} />{say(r)}</li>)}</ul> : null}
    </section>
  )
}

const EVIDENCE: Record<Turnaround['evidence'][number], Key> = { track: 'evTrack', line: 'evLine', operator: 'evOperator', route: 'evRoute', vehicle: 'evVehicle', only: 'evOnly' }
function Turn({ x, side, t }: { x: Turnaround; side: 'before' | 'after'; t: T }) {
  const l = late(x.at)
  return (
    <li className={`turn is-${side}`}>
      <a href={href('/zug', { id: x.tripId })}>
        <span className="turn-main"><TrainName line={x.line} /><b>{side === 'before' ? t('fromPlace', { s: shortName(x.place) }) : t('direction', { s: shortName(x.place) })}</b></span>
        <span className="turn-time">{t(side === 'before' ? 'arrivesAt' : 'leavesAt', { t: clock(x.at.plan, x.tz) })}{x.cancelled ? <i className="is-bad">{t('cancelled')}</i> : l !== undefined && l >= 1 ? <i className="is-bad">+{l}</i> : null}</span>
        <span className="turn-gap">{t('turnPlan', { n: x.planMinutes })}{x.liveMinutes !== undefined && x.liveMinutes !== x.planMinutes ? <i className={x.liveMinutes < x.planMinutes ? 'is-bad' : ''}>{t('turnNow', { n: Math.max(0, x.liveMinutes) })}</i> : null}</span>
        <span className={`turn-sure is-${x.certainty}`}>{t(x.certainty)}<small>{x.certainty === 'confirmed' ? x.vehicles?.slice(0, 3).join(', ') : t('because', { s: x.evidence.map((e) => t(EVIDENCE[e])).join(', ') })}</small></span>
        <Icon name="next" size={18} />
      </a>
    </li>
  )
}
function Circulation({ x, t }: { x: Insight; t: T }) {
  if (!x.before && !x.after) return null
  return (
    <section className="block is-turns">
      <h2>{t('circulation')}</h2>
      <ul className="turns">
        {x.before ? <Turn x={x.before} side="before" t={t} /> : null}
        <li className="turn is-self" aria-hidden="true"><TrainName line={x.trip.line} /><span>{shortName(x.trip.origin?.name ?? '')} – {shortName(x.trip.destination?.name ?? '')}</span></li>
        {x.after ? <Turn x={x.after} side="after" t={t} /> : null}
      </ul>
    </section>
  )
}

function Coaches({ f, t }: { f: Formation; t: T }) {
  return (
    <section className="block">
      <h2>{t('formation')}</h2>
      <p className="block-sub">{f.station}{f.track ? `, ${t('track')} ${f.track}` : ''}</p>
      <ol className="coaches">
        {f.coaches.map((c, i) => (
          <li key={i} className={`coach${c.classes.includes(1) ? ' is-first' : ''}${c.type === 'locomotive' ? ' is-loco' : ''}${c.closed ? ' is-closed' : ''}`} title={[c.sector && `${t('sector')} ${c.sector}`, c.classes.map((k) => t(k === 1 ? 'first' : 'second')).join(', '), c.closed && t('closed')].filter(Boolean).join(', ')}>
            <small>{c.sector && c.sector !== f.coaches[i - 1]?.sector ? c.sector : '\u00a0'}</small>
            <span>{c.type === 'restaurant' ? '✕' : c.classes.join('/') || ''}</span>
            <b>{c.number ?? '\u00a0'}</b>
          </li>
        ))}
      </ol>
    </section>
  )
}

/** Strecke und Halte in Kartenkoordinaten, samt geschätzter Position des Zuges */
export function routeOnMap(trip: Pick<Trip, 'calls' | 'polyline'>, now: number): RouteOnMap {
  const stops = trip.calls.map((c) => project(c.lon, c.lat))
  let path: Point[] = stops
  if (trip.polyline) {
    const i = trip.polyline.indexOf(':')
    const pts = decodePolyline(trip.polyline.slice(i + 1), Number(trip.polyline.slice(0, i)))
    if (pts.length > 1) path = pts.map(([lo, la]) => project(lo, la))
  }
  let train: Point | undefined
  let from = 0
  // Jeder Halt bekommt seinen Punkt auf der Linie, immer vorwärts gesucht
  const at = stops.map((s) => {
    let bestI = from
    let d = Infinity
    for (let i = from; i < path.length; i++) {
      const e = Math.hypot(path[i][0] - s[0], path[i][1] - s[1])
      if (e < d) { d = e; bestI = i }
    }
    from = bestI
    return bestI
  })
  for (let i = 0; i < trip.calls.length; i++) {
    const c = trip.calls[i]
    const n = trip.calls[i + 1]
    const a = c.arr && Date.parse(best(c.arr))
    const d = c.dep && Date.parse(best(c.dep))
    if ((a ?? Infinity) <= now && (d ?? 0) > now) train = path[at[i]]
    const na = n?.arr && Date.parse(best(n.arr))
    if (d && na && d <= now && na > now) train = along(path.slice(at[i], Math.max(at[i + 1], at[i] + 1) + 1), (now - d) / (na - d))
  }
  return { path, train, stops: trip.calls.map((c, i) => ({ x: stops[i][0], y: stops[i][1], name: shortName(c.name), major: i === 0 || i === trip.calls.length - 1, past: !!c.dep && Date.parse(best(c.dep)) < now })) }
}
function TripMap({ trip, now, t }: { trip: Trip; now: number; t: T }) {
  const slow = Math.floor(now / 15_000)
  // Neu rechnen reicht alle 15 Sekunden
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const r = useMemo(() => routeOnMap(trip, now), [trip, slow])
  return <section className="block is-map"><h2>{t('map')}</h2><RailMap route={r} label={`${t('map')}: ${trip.origin?.name}, ${trip.destination?.name}`} /></section>
}

export function Notices({ list, t }: { list: Notice[]; t: T }) {
  if (!list.length) return null
  return (
    <section className="block">
      <h2>{t('notices')}</h2>
      <ul className="notices">
        {list.map((n, i) => (
          <li key={i}><details open={list.length === 1}><summary>{n.title}</summary>{n.text ? <p>{n.text}</p> : null}{n.url ? <a href={n.url} target="_blank" rel="noreferrer">{t('more')}</a> : null}</details></li>
        ))}
      </ul>
    </section>
  )
}

function Sources({ list, t }: { list: SourceReport[]; t: T }) {
  const say = (s: SourceReport) =>
    s.state === 'error' ? t('srcError') : s.state === 'off' ? t('srcOff') : s.state === 'nomatch' ? t(s.id === 'transitous' || s.id === 'demo' ? 'srcPlan' : 'srcNoMatch') : s.cancelled ? t('cancelled') : s.delay === undefined ? t('srcPlan') : s.delay === 0 ? t('onTime') : t('srcDelay', { n: s.delay > 0 ? `+${s.delay}` : s.delay })
  return (
    <section className="block is-sources">
      <h2>{t('sources')}</h2>
      <p className="block-sub">{t('sourcesHint')}</p>
      <ul className="sources">
        {list.map((s) => (
          <li key={s.id} className={`is-${s.state}`}><b>{SOURCE_NAME[s.id]}</b><span>{say(s)}</span><small>{t('checked', { t: clock(s.checkedAt) })}</small></li>
        ))}
      </ul>
      <p className="quiet-link"><a href="#/daten">{t('dataTitle')}</a></p>
    </section>
  )
}
export { span }
