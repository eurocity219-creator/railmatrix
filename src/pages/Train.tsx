import { useMemo, useSyncExternalStore } from 'react'
import type { Check, Insight, Notice, Reason, SourceReport, Trip, Turnaround } from '../../shared/types.ts'
import { liveView } from '../../shared/live.ts'
import { AlikeNote } from '../components/Alike.tsx'
import { AlongLine } from '../components/AlongLine.tsx'
import { CrowdBox } from '../components/Crowd.tsx'
import { End } from '../components/Live.tsx'
import { Facts, NameTag } from '../components/Facts.tsx'
import { pathOf } from '../lib/track.ts'
import { Icon } from '../components/icons.tsx'
import { RailMap, type RouteOnMap } from '../components/RailMap.tsx'
import { RideTrain } from '../components/RideButton.tsx'
import { TrainLook } from '../components/TrainLook.tsx'
import { Stops } from '../components/Stops.tsx'
import { BackButton, IconButton, Problem, ShareButton, Skeleton, Stale, TrainName, useNow } from '../components/ui.tsx'
import { RequestError, useApi } from '../lib/api.ts'
import { best, clock, currentDelay, day, late, shortName, span } from '../lib/format.ts'
import { along, type Point, project } from '../lib/geo.ts'
import { german, type Key, type T, useT } from '../lib/i18n.ts'
import { href, type Route, useTrail } from '../lib/router.ts'
import { SOURCE_NAME } from '../lib/sources.ts'
import { savedTrains } from '../lib/store.ts'
import { resultsLink } from './Search.tsx'


function position(trip: Trip, now: number, t: T): { text: string; next?: string } {
  const calls = trip.calls.filter((c) => !c.cancelled).map((c) => ({ ...c, arr: c.arrCancelled ? undefined : c.arr, dep: c.depCancelled ? undefined : c.dep }))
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
  const trail = useTrail()
  const x = q.data
  const legs = useMemo(() => (x ? [x.trip] : []), [x])
  if (!x)
    return (
      <div className="page train-page"><header className="bar is-blue"><BackButton /><span className="bar-title"><b>{t('route')}</b></span></header>
        {q.error || !id ? <Problem error={q.error ?? new RequestError('not_found')} retry={q.reload} /> : <Skeleton rows={9} kind="stops" />}
      </div>
    )
  const { trip } = x
  const lead = trip.calls[0]
  // Wer den Zug aus einer Reise öffnet, will dort weiter, wo er einsteigen wollte
  const start = trip.calls.find((c) => c.name === route.params.get('ab')) ?? lead
  const goal = trip.calls.findLast((c) => c.name === route.params.get('an')) ?? trip.calls.at(-1)!
  const last = trip.calls.at(-1)!
  const way = liveView(trip, now)
  const delay = currentDelay(trip.calls, now)
  const pos = position(trip, now, t)
  const isSaved = saved.some((s) => s.id === id)
  const toggle = () => savedTrains.set((old) => isSaved ? old.filter((s) => s.id !== id) : [{ id, name: trip.line.name, from: start.name, to: goal.name, ab: start.name, an: goal.name, dep: start.dep?.plan ?? '', arr: goal.arr?.plan, tz: start.tz, demo: trip.demo }, ...old])
  const partly = !trip.cancelled && trip.calls.some((c) => c.cancelled || c.arrCancelled || c.depCancelled)
  const skipped = trip.calls.filter((c) => c.cancelled).map((c) => shortName(c.name))
  const stuck = trip.cancelled || start.cancelled || start.depCancelled || goal.cancelled || goal.arrCancelled
  const used = new Set(x.reasons.map((r) => r.notice))
  return (
    <div className="page train-page">
      <header className={`bcard is-train${trip.cancelled ? ' is-cancelled' : ''}`}>
        <div className="display-tools">
          <span className={trail ? 'is-trail' : undefined}><BackButton /></span>
          <span className="grow" />
          <IconButton icon="save" fill={isSaved} pressed={isSaved} label={t(isSaved ? 'unsave' : 'save')} onClick={toggle} />
          <ShareButton title={`${trip.line.name}, ${trip.destination?.name}`} />
        </div>
        <div className="live-top">
          <h1><TrainName line={trip.line} size="large" />{trip.line.number && !trip.line.name.includes(trip.line.number) ? <small>{trip.line.number}</small> : null}</h1>
          <NameTag title={trip.line.title} />
          <span className={`live-pill is-${trip.cancelled || partly || (delay ?? 0) >= 1 ? 'bad' : delay === undefined ? 'none' : 'good'}`}>
            {trip.cancelled ? t('cancelled') : partly ? t('partCancelled') : delay === undefined ? t('planOnly') : delay >= 1 ? t('lateBy', { n: delay }) : delay <= -1 ? t('earlyBy', { n: -delay }) : t('onTime')}
          </span>
        </div>
        <div className="live-ends">
          <End c={{ name: trip.origin?.name ?? lead.name, tz: lead.tz }} m={lead.dep ?? lead.arr} side="from" t={t} />
          <End c={{ name: trip.destination?.name ?? last.name, tz: last.tz }} m={last.arr ?? last.dep} side="to" t={t} />
        </div>
        <div className="live-track" aria-hidden="true">
          <i className="live-done" style={{ width: `${way.progress * 100}%` }} />
          {way.stops.map((c, i) => <i key={i} className={`live-stop${c.at <= way.progress ? ' is-past' : ''}`} style={{ left: `${c.at * 100}%` }} />)}
          <span className="live-train" style={{ left: `${way.progress * 100}%` }}><Icon name="train" size={20} /></span>
        </div>
        {trip.cancelled ? null : <p className="train-where" aria-live="polite"><b>{pos.text}</b>{pos.next ? <span>{pos.next}{partly && (delay ?? 0) >= 1 ? `, +${delay} min` : ''}</span> : null}</p>}
        {skipped.length && partly ? <p className="display-note">{t('partNote', { s: skipped.slice(0, 5).join(', ') + (skipped.length > 5 ? ' …' : '') })}</p> : null}
        {stuck && goal !== start ? <a className="button is-main" href={resultsLink({ id: start.id, name: start.name, lat: start.lat, lon: start.lon, kind: 'stop' }, { id: goal.id, name: goal.name, lat: goal.lat, lon: goal.lon, kind: 'stop' }, { time: start.dep && Date.parse(start.dep.plan) > now ? start.dep.plan : undefined, rescue: true })}>{t('replaceFrom', { s: shortName(start.name) })}</a>
          : <a className="button is-main" href={href('/live', { zug: id, ab: route.params.get('ab'), an: route.params.get('an') })}><Icon name="train" size={20} />{t('liveOpen')}</a>}
      </header>
      <Stale q={q} />
      <div className="train-body">
        <AlikeNote leg={trip} ab={start.name} an={goal.name} />
        <RideTrain key={id} leg={trip} from={route.params.get('ab') ?? undefined} to={route.params.get('an') ?? undefined} />
        <Why x={x} delay={delay} partly={partly} t={t} />
        <section className="block is-route">
          <h2>{t('route')}</h2>
          <p className="block-sub">{lead.dep ? day(lead.dep.plan, t, true, lead.tz) : null}{trip.line.operator ? `, ${trip.line.operator}` : ''}</p>
          <Stops calls={trip.calls} mode={trip.line.mode} from={route.params.get('ab') ?? undefined} to={route.params.get('an') ?? undefined} live={trip.live} gone={trip.cancelled} />
          <ul className="facts">
            {trip.bikes ? <li><Icon name="bike" size={18} />{t('bikesOk')}</li> : null}
            {x.vehicles?.length ? <li><Icon name="train" size={18} />{t('vehicles')}: {x.vehicles.slice(0, 6).join(', ')}</li> : null}
          </ul>
        </section>
        <Facts leg={trip} formation={x.formation} />
        <CrowdBox leg={trip} x={x} ab={route.params.get('ab') ?? undefined} />
        <Circulation x={x} t={t} />
        <TrainLook trip={trip} formation={x.formation} />
        <TripMap trip={trip} now={now} t={t} />
        <AlongLine legs={legs} />
        <Notices list={trip.notices.filter((n) => !used.has(n.title))} t={t} />
        <Sources list={x.sources} check={x.check} t={t} />
      </div>
    </div>
  )
}

function Why({ x, delay, partly, t }: { x: Insight; delay?: number; partly: boolean; t: T }) {
  const en = !german()
  const reasons = x.reasons.filter((r) => r.kind === 'delay')
  const quality = x.reasons.filter((r) => r.kind === 'quality')
  const steps = x.trip.cancelled ? [] : x.steps
  const bad = x.trip.cancelled || partly || (delay ?? 0) >= 3 || ((delay ?? 0) >= 1 && (reasons.length > 0 || steps.length > 0)) || steps.some((s) => s.minutes >= 3)
  if (!bad && !quality.length && !x.knockOn) return null
  const say = (r: Reason) => (en ? r.textEn ?? r.text : r.text)
  const end = late(x.trip.calls.at(-1)!.arr) ?? 0
  return (
    <section className="block is-why">
      {bad ? <h2>{x.trip.cancelled || (partly && (delay ?? 0) < 3) ? t('whyCancelled') : (delay ?? 0) >= 1 ? t('whyLate') : end >= 1 ? t('whyLater', { n: end }) : t('why')}</h2> : null}
      {bad ? (
        reasons.length ? (
          <ul className="reasons">
            {reasons.slice(0, 4).map((r, i) => (
              <li key={r.text} className={i ? 'is-older' : ''}><b>{say(r)}</b>{r.detail ? <p>{r.detail}</p> : null}<small>{t('reportedBy', { s: SOURCE_NAME[r.src] })}{r.at ? ` ${t('reportedAt', { t: clock(r.at) })}` : ''}</small></li>
            ))}
          </ul>
        ) : <p className="no-reason">{t('noReason')}</p>
      ) : null}
      {x.knockOn ? <p className="knock-on"><Icon name="warn" size={18} />{t('knockOn', { t: clock(x.knockOn.at, x.trip.calls[0].tz), n: x.knockOn.minutes })}</p> : null}
      {bad ? ([[t('arose'), steps.filter((s) => !s.ahead)], [t('expected'), steps.filter((s) => s.ahead)]] as const).map(([title, part]) => part.length ? (
        <div key={title}>
          <h3>{title}</h3>
          <ul className="steps">
            {part.map((s, i) => (
              <li key={i} className={s.minutes > 0 ? 'is-lost' : 'is-won'}>
                <b>{s.minutes > 0 ? '+' : '−'}{Math.abs(s.minutes)}</b>
                <span>{s.dwell ? (s.from === x.trip.calls[0].name ? t('stepStart', { a: s.from }) : t('stepAt', { a: s.from })) : t('stepBetween', { a: s.from, b: s.to })}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null) : null}
      {quality.length ? <ul className="quality">{quality.map((r) => <li key={r.text}><Icon name="info" size={18} />{say(r)}</li>)}</ul> : null}
    </section>
  )
}

const EVIDENCE: Record<Turnaround['evidence'][number], Key> = { track: 'evTrack', line: 'evLine', operator: 'evOperator', route: 'evRoute', vehicle: 'evVehicle', only: 'evOnly' }
function Turn({ x, side, t }: { x: Turnaround; side: 'before' | 'after'; t: T }) {
  const l = late(x.at)
  const more = !x.cancelled && x.liveMinutes !== undefined && x.liveMinutes !== x.planMinutes
  return (
    <li className={`turn is-${side}`}>
      <a href={href('/zug', { id: x.tripId })}>
        <span className="turn-main"><TrainName line={x.line} /><b>{side === 'before' ? t('fromPlace', { s: shortName(x.place) }) : t('direction', { s: shortName(x.place) })}</b></span>
        <span className="turn-time">{t(side === 'before' ? 'arrivesAt' : 'leavesAt', { t: clock(x.at.plan, x.tz) })}{x.cancelled ? <i className="is-bad">{t('cancelled')}</i> : l !== undefined && l >= 1 ? <i className="is-bad">+{l}</i> : null}</span>
        <span className="turn-gap">{x.cancelled ? t('turnGone') : t('turnPlan', { n: x.planMinutes })}{more ? <i className={x.liveMinutes! < x.planMinutes ? 'is-bad' : ''}>{t('turnNow', { n: Math.max(0, x.liveMinutes!) })}</i> : null}</span>
        <Icon name="next" size={18} />
      </a>
      {x.cancelled ? null : (
        <details className={`turn-sure is-${x.certainty}`}><summary>{t(x.certainty)}</summary><small>{x.certainty === 'confirmed' ? x.vehicles?.slice(0, 3).join(', ') : t('because', { s: x.evidence.map((e) => t(EVIDENCE[e])).join(', ') })}</small></details>
      )}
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

/** Strecke und Halte in Kartenkoordinaten, samt geschätzter Position des Zuges */
export function routeOnMap(trip: Pick<Trip, 'calls' | 'polyline' | 'cancelled'>, now: number): RouteOnMap {
  const stops = trip.calls.map((c) => project(c.lon, c.lat))
  const path: Point[] = pathOf(trip).path.map(([lo, la]) => project(lo, la))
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
  return { path, train: trip.cancelled ? undefined : train, stops: trip.calls.map((c, i) => ({ x: stops[i][0], y: stops[i][1], name: shortName(c.name), major: i === 0 || i === trip.calls.length - 1, past: !!c.dep && Date.parse(best(c.dep)) < now })) }
}
/** Die kleine Karte ist die Vorschau, ein Tipp öffnet die große. */
export function MapLink({ to, t, children }: { to?: string; t: T; children: React.ReactNode }) {
  return to ? <a className="map-open" href={to}>{children}<span className="button"><Icon name="full" size={18} />{t('openMap')}</span></a> : <>{children}</>
}
function TripMap({ trip, now, t }: { trip: Trip; now: number; t: T }) {
  const slow = Math.floor(now / 15_000)
  // Neu rechnen reicht alle 15 Sekunden
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const r = useMemo(() => routeOnMap(trip, now), [trip, slow])
  return <section className="block is-map"><h2>{t('map')}</h2><MapLink to={trip.demo ? undefined : href('/karte', { zug: trip.tripId })} t={t}><RailMap route={r} label={`${t('map')}: ${trip.origin?.name}, ${trip.destination?.name}`} /></MapLink></section>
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

/** Sagen zwei Quellen dasselbe, ist die Zeit doppelt belegt. Sonst steht hier, wer was sagt. */
function CrossCheck({ x, t }: { x: Check; t: T }) {
  const min = (n: number) => (n > 0 ? `+${n}` : String(n))
  const same = Math.max(...x.values.map((v) => v.delay)) - Math.min(...x.values.map((v) => v.delay)) <= 1
  return (
    <div className={`check is-${same ? 'same' : 'split'}`}>
      <Icon name={same ? 'check' : 'warn'} size={22} />
      <div>
        <b>{t(same ? 'agree' : 'differ', { n: x.values.length })}</b>
        <p>{t('compareAt', { s: shortName(x.stop), t: clock(x.plan, x.tz) })}</p>
        <ul>{x.values.map((v) => <li key={v.src}><span>{SOURCE_NAME[v.src]}</span><b className={v.delay >= 1 ? 'is-bad' : 'is-good'}>{min(v.delay)}</b></li>)}</ul>
        {same || !x.shown ? null : <p>{t('weShow', { s: SOURCE_NAME[x.shown] })}</p>}
      </div>
    </div>
  )
}
function Sources({ list, check, t }: { list: SourceReport[]; check?: Check; t: T }) {
  const say = (s: SourceReport) =>
    s.state === 'error' ? t('srcError') : s.state === 'off' ? t('srcOff') : s.state === 'nomatch' ? t(s.id === 'transitous' || s.id === 'demo' ? 'srcPlan' : 'srcNoMatch') : s.cancelled ? t('cancelled') : s.delay === undefined ? t('srcPlan') : s.delay === 0 ? t('onTime') : t('srcDelay', { n: s.delay > 0 ? `+${s.delay}` : s.delay })
  return (
    <section className="block is-sources">
      <h2>{t('sources')}</h2>
      <p className="block-sub">{t('sourcesHint')}</p>
      {check ? <CrossCheck x={check} t={t} /> : null}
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
