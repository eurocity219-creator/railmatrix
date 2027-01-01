import { useMemo, useState, useSyncExternalStore } from 'react'
import type { Call, Journey, TripLeg, WalkLeg } from '../../shared/types.ts'
import { AlikeNote } from '../components/Alike.tsx'
import { AlongLine } from '../components/AlongLine.tsx'
import { Bell } from '../components/Bell.tsx'
import { Facts, NameTag } from '../components/Facts.tsx'
import { Icon } from '../components/icons.tsx'
import { trouble } from '../components/Connection.tsx'
import { End } from '../components/Live.tsx'
import { RailMap } from '../components/RailMap.tsx'
import { RideJourney } from '../components/RideButton.tsx'
import { Stops } from '../components/Stops.tsx'
import { BackButton, Delay, IconButton, Problem, ShareButton, Sheet, Skeleton, Stale, Time, Track, TrainName, useNow } from '../components/ui.tsx'
import { needsSeat, outsidePass } from '../../shared/pass.ts'
import { RequestError, useApi } from '../lib/api.ts'
import { best, changes, day, late, sameStop, shortName, span, transfer } from '../lib/format.ts'
import { type T, useT } from '../lib/i18n.ts'
import { keepJourney, knownJourney } from '../lib/known.ts'
import { href, type Route } from '../lib/router.ts'
import { savedJourneys, settings } from '../lib/store.ts'
import { resultsLink } from './Search.tsx'
import { MapLink, Notices, routeOnMap } from './Train.tsx'

/** Start und Ziel der Reise. Führt am Ende noch ein Fußweg weiter, ist das Ziel dort und nicht am letzten Bahnhof. */
const ends = (j: Journey, names: URLSearchParams) => {
  const trips = j.legs.filter((l): l is TripLeg => l.type === 'trip')
  const head = j.legs[0]
  const tail = j.legs.at(-1)
  const named = (c: Call, given: string | null) => (/^(START|END)$/.test(c.name) ? { ...c, name: given ?? c.name } : c)
  const from = head?.type === 'walk' && head.minutes >= 1 ? named(head.from, names.get('von')) : trips[0]?.calls[0]
  const to = tail?.type === 'walk' && tail.minutes >= 1 ? named(tail.to, names.get('nach')) : trips.at(-1)?.calls.at(-1)
  return { trips, from, to: to && /^END$/.test(to.name) ? trips.at(-1)?.calls.at(-1) : to, tz: trips[0]?.calls[0].tz, tzEnd: trips.at(-1)?.calls.at(-1)?.tz }
}

export function JourneyPage({ route }: { route: Route }) {
  const t = useT()
  const id = route.params.get('id') ?? ''
  const q = useApi<Journey>(id ? 'journey' : null, { id }, 30_000)
  const saved = useSyncExternalStore(savedJourneys.subscribe, savedJourneys.get)
  const mine = saved.find((s) => s.id === id)
  const now = useNow(15_000)
  const j = q.data ?? knownJourney(id) ?? mine?.journey
  if (!j)
    return (
      <div className="page journey-page"><header className="bar is-blue"><BackButton /><span className="bar-title"><b>{t('results')}</b></span></header>
        {q.error || !id ? <Problem error={q.error ?? new RequestError('not_found')} retry={q.reload} /> : <Skeleton rows={8} kind="stops" />}
      </div>
    )
  const { trips, from, to, tz, tzEnd } = ends(j, route.params)
  const issue = trouble(j, t)
  const toggle = () => savedJourneys.set((old) => mine ? old.filter((s) => s.id !== id) : [{ id, from: from!.name, to: to!.name, journey: j, at: new Date().toISOString(), demo: settings.get().demo }, ...old].slice(0, 30))
  const arrDelay = late(j.arr)
  const notices = trips.flatMap((l) => l.notices).filter((n, i, all) => all.findIndex((o) => o.title === n.title) === i)
  const t0 = Date.parse(best(j.dep))
  const t1 = Date.parse(best(j.arr))
  const progress = Math.min(1, Math.max(0, (now - t0) / (t1 - t0 || 1)))
  const swaps = trips.slice(1).filter((l) => !l.stay).map((l) => (Date.parse(best(l.calls[0].dep!)) - t0) / (t1 - t0 || 1))
  const live = trips.some((l) => l.live)
  const wait = Math.round((t0 - now) / 60_000)
  const ended = now > t1
  return (
    <div className="page journey-page">
      <section className={`bcard is-journey${issue?.level === 'bad' ? ' is-broken' : ''}`} data-ticket={id}>
        <div className="display-tools">
          <BackButton /><span className="grow" />
          <Bell list={trips.filter((l) => !l.cancelled && Date.parse(best(l.calls.at(-1)!.arr!)) > Date.now()).map((l) => ({ leg: l, ab: l.calls[0].name, an: l.calls.at(-1)!.name, url: href('/live', { reise: id }) }))} />
          <IconButton icon="save" fill={!!mine} pressed={!!mine} label={t(mine ? 'unsave' : 'save')} onClick={toggle} />
          <ShareButton title={`${from?.name}, ${to?.name}`} />
        </div>
        <h1 className="visually-hidden">{from?.name}, {to?.name}</h1>
        <p className="live-top"><b className="trip-day">{day(j.dep.plan, t, true, tz)}</b>
          <span className={`live-pill is-${issue?.level === 'bad' || (arrDelay ?? 0) >= 1 ? 'bad' : arrDelay === undefined || !live ? 'none' : 'good'}`}>{issue?.level === 'bad' ? t(/* Anschluss weg oder Zug weg */ trips.some((l) => l.cancelled) ? 'cancelled' : 'missed') : arrDelay === undefined || !live ? t('planOnly') : arrDelay >= 1 ? t('lateBy', { n: arrDelay }) : arrDelay <= -1 ? t('earlyBy', { n: -arrDelay }) : t('onTime')}</span>
        </p>
        <div className="live-ends"><End c={{ name: from?.name ?? '', tz }} m={j.dep} side="from" t={t} /><End c={{ name: to?.name ?? '', tz: tzEnd }} m={j.arr} side="to" t={t} /></div>
        <div className="live-track" aria-hidden="true">
          <i className="live-done" style={{ width: `${progress * 100}%` }} />
          {swaps.map((x, i) => <i key={i} className="live-swap" style={{ left: `${x * 100}%` }} />)}
          <span className="live-train" style={{ left: `${progress * 100}%` }}><Icon name="train" size={20} /></span>
        </div>
        <p className="live-way"><span><b>{span(j.minutes, t)}</b>{changes(j.transfers, t)}</span>{ended || wait < 0 ? null : <span><b>{wait > 1440 ? day(j.dep.plan, t, false, tz) : t('lvIn', { t: span(wait, t) })}</b>{trips[0] ? trips[0].line.name : ''}</span>}</p>
        {ended ? null : <a className="button is-main" href={href('/live', { reise: id })} onClick={() => keepJourney(j)}><Icon name="train" size={20} />{t('liveOpen')}</a>}
      </section>
      <Stale q={q.data || !q.error ? q : { ...q, at: Date.parse(j.updatedAt ?? mine?.at ?? '') || undefined }} />
      <div className="journey-body">
        {issue || (arrDelay ?? 0) >= 60 ? (
          <div className="journey-notes">
            {issue ? <p className={`journey-issue issue is-${issue.level}`}><Icon name="warn" size={20} />{issue.text}</p> : null}
            {(arrDelay ?? 0) >= 60 ? <p className="hint"><Icon name="info" size={20} />{t('compensation')}</p> : null}
          </div>
        ) : null}
        <ol className="legs">
          {j.legs.map((l, i) => {
            if (l.type === 'walk') {
              const between = i > 0 && i < j.legs.length - 1
              return between ? null : <Walk key={i} l={l} t={t} />
            }
            const next = j.legs[i + 1]
            const after = next?.type === 'walk' ? j.legs[i + 2] : next
            return (
              <li key={i} className="leg">
                <Leg l={l} />
                <AlikeNote leg={l} />
                {after?.type === 'trip' ? <Change a={l} b={after} walk={next.type === 'walk' ? next : undefined} dest={to!} t={t} /> : null}
              </li>
            )
          })}
        </ol>
        <div className="gutter"><RideJourney j={j} /></div>
        <JourneyMap j={j} id={id} t={t} />
        <AlongLine legs={trips} />
        <Notices list={notices} t={t} />
      </div>
    </div>
  )
}

function Walk({ l, t }: { l: WalkLeg; t: T }) {
  if (l.minutes < 1) return null
  return <li className="leg-walk"><Icon name="walk" size={20} /><span>{t('walkTo', { n: l.minutes, s: /^(START|END)$/.test(l.to.name) ? '…' : shortName(l.to.name) })}{l.meters ? <small>{t('meters', { n: l.meters })}</small> : null}</span></li>
}

function Leg({ l }: { l: TripLeg }) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const [facts, setFacts] = useState(false)
  const { pass } = useSyncExternalStore(settings.subscribe, settings.get)
  const a = l.calls[0]
  const b = l.calls.at(-1)!
  const mid = l.calls.length - 2
  const minutes = Math.round((Date.parse(best(b.arr!)) - Date.parse(best(a.dep!))) / 60_000)
  const link = href('/zug', { id: l.tripId, ab: a.name, an: b.name })
  const end = (c: Call, m: Call['dep'], side: 'from' | 'to') => (
    <div className={`leg-end is-${side}`}>
      <Time m={m} tz={c.tz} cancelled={l.cancelled || c.cancelled} />
      <i className="leg-dot" aria-hidden="true" />
      <b>{c.name}</b>
      <span className="leg-track"><small>{t('track')}</small><Track now={c.track} plan={c.planTrack} sector={c.sector} /></span>
    </div>
  )
  return (
    <article className={`leg-box mode-line-${l.line.mode}${l.cancelled ? ' is-cancelled' : ''}`}>
      <a className="leg-train" href={link}>
        <TrainName line={l.line} size="large" cancelled={l.cancelled} />
        <span className="leg-info">
          <b>{t('direction', { s: shortName(l.destination?.name ?? l.headsign ?? '') })}</b>
          <Delay minutes={late(a.dep)} live={l.live} cancelled={l.cancelled} />
          {needsSeat(l) ? <small>{t('reservationNeeded')}</small> : null}
          {pass && outsidePass(l.line) ? <small className="is-bad">{t('notInPass')}</small> : null}
        </span>
        <Icon name="next" size={18} />
      </a>
      <div className="leg-way">
        {end(a, a.dep, 'from')}
        <div className="leg-mid">
          {mid > 0 ? (
            <button type="button" className="leg-more" aria-expanded={open} onClick={() => setOpen(!open)}>{mid === 1 ? t('stops1') : t('stopsN', { n: mid })}, {span(minutes, t)}<Icon name={open ? 'up' : 'down'} size={16} /></button>
          ) : <p className="leg-more is-plain">{t('nonstop')}, {span(minutes, t)}</p>}
          {open ? <Stops calls={l.calls.slice(1, -1)} mode={l.line.mode} live={l.live} inner /> : null}
        </div>
        {end(b, b.arr, 'to')}
      </div>
      {l.line.title || !/^(bus|coach|tram|subway|cable)$/.test(l.line.mode) ? <p className="leg-extra"><NameTag title={l.line.title} />{/^(bus|coach|tram|subway|cable)$/.test(l.line.mode) ? null : <button type="button" className="leg-know" onClick={() => setFacts(true)}><Icon name="info" size={18} />{t('lvInfo')}</button>}</p> : null}
      {facts ? <Sheet title={l.line.name} onClose={() => setFacts(false)}><Facts leg={l} title={false} /></Sheet> : null}
    </article>
  )
}

function Change({ a, b, walk, dest, t }: { a: TripLeg; b: TripLeg; walk?: WalkLeg; dest: { id: string; name: string; lat: number; lon: number }; t: T }) {
  if (b.stay) return <p className="change is-safe"><Icon name="train" size={20} /><b>{t('staySeated')}</b></p>
  const x = transfer(a, b, walk?.minutes ?? 0)
  const here = a.calls.at(-1)!
  const moved = walk && walk.minutes >= 1 && !sameStop(here.name, b.calls[0].name)
  return (
    <div className={`change is-${x.state}`}>
      <Icon name={x.state === 'missed' ? 'warn' : moved ? 'walk' : 'swap'} size={20} />
      <div>
        <b>{x.state === 'missed' ? t('missed') : t('changeTime', { n: x.minutes })}</b>
        <span>{x.state === 'missed' ? null : t(x.state)}</span>
        {moved ? <small>{t('walkTo', { n: walk.minutes, s: shortName(b.calls[0].name) })}</small> : null}
        {x.state !== 'safe' ? (
          <a href={resultsLink({ id: here.id, name: here.name, lat: here.lat, lon: here.lon, kind: 'stop' }, { id: dest.id, name: dest.name, lat: dest.lat, lon: dest.lon, kind: 'stop' }, { time: best(here.arr!), rescue: x.state === 'missed' })}>{t(x.state === 'missed' ? 'onward' : 'altFind', { s: shortName(here.name) })}</a>
        ) : null}
      </div>
    </div>
  )
}

function JourneyMap({ j, id, t }: { j: Journey; id: string; t: T }) {
  const now = useNow(30_000)
  const r = useMemo(() => {
    const parts = j.legs.filter((l): l is TripLeg => l.type === 'trip').map((l) => routeOnMap(l, now))
    return {
      path: parts.flatMap((p) => p.path), train: parts.find((p) => p.train)?.train,
      stops: parts.flatMap((p, i) => [p.stops[0], ...(i === parts.length - 1 ? [p.stops.at(-1)!] : [])]).map((s) => ({ ...s, major: true })),
    }
  }, [j, now])
  return <section className="block is-map"><h2>{t('map')}</h2><MapLink to={settings.get().demo ? undefined : href('/karte', { reise: id })} t={t}><RailMap route={r} label={t('map')} /></MapLink></section>
}
