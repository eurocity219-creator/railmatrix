import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { kmOf, liveView } from '../../shared/live.ts'
import type { Call, Formation, Insight, Journey, Station, TripLeg } from '../../shared/types.ts'
import { AlikeNote } from '../components/Alike.tsx'
import { AlongLine } from '../components/AlongLine.tsx'
import { Bell, type Target } from '../components/Bell.tsx'
import { CrowdBox } from '../components/Crowd.tsx'
import { Facts, NameTag } from '../components/Facts.tsx'
import { Icon } from '../components/icons.tsx'
import { LivePanel } from '../components/Live.tsx'
import { RailMap } from '../components/RailMap.tsx'
import { Stops } from '../components/Stops.tsx'
import { BackButton, Empty, IconButton, Problem, ShareButton, Skeleton, Stale, Time, Track, TrainName, useNow } from '../components/ui.tsx'
import { RequestError, useApi } from '../lib/api.ts'
import { stage, tripsOf, upNext } from '../lib/follow.ts'
import { best, sameStop, shortName, transfer } from '../lib/format.ts'
import { useT } from '../lib/i18n.ts'
import { knownJourney } from '../lib/known.ts'
import { hasNative, showNative } from '../lib/native.ts'
import { go, href, type Route } from '../lib/router.ts'
import { savedJourneys, savedTrains, settings } from '../lib/store.ts'
import { resultsLink } from './Search.tsx'
import { MapLink, routeOnMap } from './Train.tsx'

const spotOf = (c: Call): Station => ({ id: c.id, name: c.name, lat: c.lat, lon: c.lon, kind: 'stop' })
export const liveLink = (x: { reise?: string; zug?: string; ab?: string; an?: string }) => href('/live', x)
/** Sektoren je Klasse, wenn die Bahn die Reihung von heute nennt */
export function sectorsOf(f: Formation | undefined, station: string): { all?: string; first?: string; second?: string } {
  if (!f || f.planned || !sameStop(f.station, station)) return {}
  const range = (cls?: number) => {
    const s = [...new Set(f.coaches.filter((c) => c.type !== 'locomotive' && !c.closed && (cls === undefined || c.classes.includes(cls))).flatMap((c) => (c.sector ? [...c.sector.replace(/[^A-Z]/gi, '').toUpperCase()] : [])))].sort()
    return s.length ? (s.length > 1 ? `${s[0]}–${s.at(-1)}` : s[0]) : undefined
  }
  return { all: range(), first: range(1), second: range(2) }
}

export function LivePage({ route }: { route: Route }) {
  const t = useT()
  const p = route.params
  const now = useNow(15_000)
  const journeys = useSyncExternalStore(savedJourneys.subscribe, savedJourneys.get)
  const trains = useSyncExternalStore(savedTrains.subscribe, savedTrains.get)
  const { demo } = useSyncExternalStore(settings.subscribe, settings.get)
  // Ohne Angabe: die nächste gemerkte Fahrt. Darauf zeigt auch das Kürzel am Homescreen.
  const auto = p.get('reise') || p.get('zug') ? undefined : upNext(journeys, trains, now, demo, 14 * 86_400_000)
  const reise = p.get('reise') ?? (auto?.kind === 'reise' ? auto.s.id : undefined)
  const zug = p.get('zug') ?? (auto?.kind === 'zug' ? auto.s.id : undefined)
  const q = useApi<Journey>(reise ? 'journey' : null, { id: reise }, 30_000)
  const mine = journeys.find((s) => s.id === reise)
  const j = reise ? q.data ?? knownJourney(reise) ?? mine?.journey : undefined
  const legs = j ? tripsOf(j) : []
  const at = j ? stage(j, now) : 0
  const leg = legs[at]
  const id = leg?.tripId ?? zug
  const ab = leg?.calls[0].name ?? p.get('ab') ?? (auto?.kind === 'zug' ? auto.s.ab : undefined) ?? undefined
  const an = leg?.calls.at(-1)!.name ?? p.get('an') ?? (auto?.kind === 'zug' ? auto.s.an : undefined) ?? undefined
  const x = useApi<Insight>(id ? 'trip' : null, { id }, 20_000)
  if (!id && !(reise && q.loading)) return (
    <div className="page"><header className="bar is-blue"><BackButton /><h1 className="bar-title"><b>{t('live')}</b></h1></header>
      {reise && q.error ? <Problem error={q.error} retry={q.reload} /> : <Empty icon="train" title={t('lvEmpty')}><p>{t('lvEmptyHint')}</p><a className="button is-main" href="#/">{t('search')}</a></Empty>}
    </div>
  )
  const trip: TripLeg | undefined = x.data?.trip ?? leg
  if (!trip) return <div className="page"><header className="bar is-blue"><BackButton /><h1 className="bar-title"><b>{t('live')}</b></h1></header>{x.error ? <Problem error={x.error ?? new RequestError('not_found')} retry={x.reload} /> : <Skeleton rows={7} kind="stops" />}</div>
  return <Ride key={id} trip={trip} x={x.data} ab={ab} an={an} j={j} at={at} reise={reise} stale={x} free={!leg} />
}

function Ride({ trip, x, ab, an, j, at, reise, stale, free }: { trip: TripLeg; x?: Insight; ab?: string; an?: string; j?: Journey; at: number; reise?: string; stale: ReturnType<typeof useApi<Insight>>; free: boolean }) {
  const t = useT()
  const now = useNow(15_000)
  const v = liveView(trip, now, ab, an)
  const sec = sectorsOf(x?.formation, v.from.name)
  const legs = j ? tripsOf(j) : []
  const url = reise ? liveLink({ reise }) : liveLink({ zug: trip.tripId, ab: v.from.name, an: v.to.name })
  const bells: Target[] = (legs.length ? legs.slice(at) : [trip]).filter((l) => !l.cancelled).map((l) => ({ leg: l, ab: legs.length ? l.calls[0].name : v.from.name, an: legs.length ? l.calls.at(-1)!.name : v.to.name, url }))
  const saved = useSyncExternalStore(savedTrains.subscribe, savedTrains.get)
  const journeys = useSyncExternalStore(savedJourneys.subscribe, savedJourneys.get)
  const isSaved = reise ? journeys.some((s) => s.id === reise) : saved.some((s) => s.id === trip.tripId)
  const save = () => {
    if (reise && j) savedJourneys.set((o) => (isSaved ? o.filter((s) => s.id !== reise) : [{ id: reise, from: legs[0].calls[0].name, to: legs.at(-1)!.calls.at(-1)!.name, journey: j, at: new Date().toISOString(), demo: settings.get().demo }, ...o].slice(0, 30)))
    else savedTrains.set((o) => (isSaved ? o.filter((s) => s.id !== trip.tripId) : [{ id: trip.tripId, name: trip.line.name, from: v.from.name, to: v.to.name, ab: v.from.name, an: v.to.name, dep: v.from.dep?.plan ?? '', arr: v.to.arr?.plan, tz: v.from.tz, demo: settings.get().demo }, ...o]))
  }
  const [i0, i1] = [trip.calls.indexOf(v.from), trip.calls.indexOf(v.to)]
  // Auf der Strecke zählen nur die Halte, die noch kommen
  const rest = trip.calls.slice(i0, i1 + 1)
  const slow = Math.floor(now / 15_000)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const r = useMemo(() => routeOnMap(trip, now), [trip, slow])
  const own = useMemo(() => [trip], [trip])
  const range = useMemo((): [number, number] => { const { km } = kmOf(trip); return [km[i0], km[i1]] }, [trip, i0, i1])
  const direction = shortName(trip.destination?.name ?? trip.headsign ?? trip.calls.at(-1)!.name)
  const waiting = v.phase === 'later' || v.phase === 'soon' || v.phase === 'board'
  return (
    <div className="page live-page">
      <LivePanel leg={trip} ab={v.from.name} an={v.to.name} sector={v.from.sector ?? sec.all} name={<NameTag title={trip.line.title} />} tools={
        <div className="display-tools"><BackButton /><span className="grow" /><Bell list={bells} /><IconButton icon="save" fill={isSaved} pressed={isSaved} label={t(isSaved ? 'unsave' : 'save')} onClick={save} /><ShareButton title={`${trip.line.name}, ${v.from.name} – ${v.to.name}`} /></div>
      } />
      {v.phase === 'cancelled' ? <div className="train-actions"><a className="button is-main" href={resultsLink(spotOf(v.from), spotOf(legs.length ? legs.at(-1)!.calls.at(-1)! : v.to), { time: v.from.dep && Date.parse(v.from.dep.plan) > now ? v.from.dep.plan : undefined, rescue: true })}>{t('replaceFrom', { s: shortName(v.from.name) })}</a></div> : null}
      <Stale q={stale} />
      {free ? <Ends trip={trip} from={i0} to={i1} /> : null}
      <div className="train-body">
        <AlikeNote leg={trip} ab={v.from.name} an={v.to.name} quiet={!waiting} />
        {waiting ? (
          <section className="block is-look-for">
            <h2>{t('lvLook')}</h2>
            <p>{t('lvLookText', { l: trip.line.name, z: direction })}</p>
            {sec.first || sec.second ? <ul className="sectors">{sec.first ? <li><b>{sec.first}</b><span>{t('class1')}</span></li> : null}{sec.second ? <li><b>{sec.second}</b><span>{t('class2')}</span></li> : null}</ul> : null}
            <p className="quiet-link"><a href="#/hilfe">{t('stHelp')}</a></p>
          </section>
        ) : null}
        <section className="block is-route">
          <h2>{t(v.stopsLeft === 1 && v.phase === 'ride' ? 'lvStopsLeft1' : 'route')}</h2>
          <Stops calls={rest} mode={trip.line.mode} from={v.from.name} to={v.to.name} live={trip.live} gone={trip.cancelled} />
        </section>
        <Then legs={legs} at={at} />
        <Facts leg={trip} formation={x?.formation} />
        <CrowdBox leg={trip} x={x} ab={v.from.name} />
        <AlongLine legs={own} range={range} done={v.phase === 'ride' || v.phase === 'halt' ? v.kmDone : v.phase === 'done' ? Infinity : undefined} />
        <section className="block is-map"><h2>{t('map')}</h2><MapLink to={settings.get().demo ? undefined : href('/karte', { zug: trip.tripId })} t={t}><RailMap route={r} label={t('map')} /></MapLink></section>
        <div className="gutter">{hasNative() ? <button type="button" className="button is-main" onClick={() => showNative({ id: trip.tripId, ab: v.from.name, an: v.to.name })}><Icon name="bell" size={20} />{t('ntSteady')}</button> : <Awake />}<a className="ext-link" href={href('/zug', { id: trip.tripId, ab: v.from.name, an: v.to.name })}><span><b>{t('lvAll')}</b><small>{t('lvAllText')}</small></span><Icon name="next" size={20} /></a></div>
      </div>
    </div>
  )
}
/** Ein- und Ausstieg wählen, wenn man den Zug ohne Reise verfolgt */
function Ends({ trip, from, to }: { trip: TripLeg; from: number; to: number }) {
  const t = useT()
  const set = (a: number, b: number) => go(liveLink({ zug: trip.tripId, ab: trip.calls[a].name, an: trip.calls[b].name }), true)
  return (
    <div className="live-pick">
      <label><span>{t('lvFrom')}</span><select value={from} onChange={(e) => set(+e.target.value, Math.max(to, +e.target.value + 1))}>{trip.calls.slice(0, -1).map((c, i) => <option key={i} value={i}>{shortName(c.name)}</option>)}</select></label>
      <label><span>{t('lvTo')}</span><select value={to} onChange={(e) => set(from, +e.target.value)}>{trip.calls.map((c, i) => (i > from ? <option key={i} value={i}>{shortName(c.name)}</option> : null))}</select></label>
    </div>
  )
}

function Then({ legs, at }: { legs: TripLeg[]; at: number }) {
  const t = useT()
  const rest = legs.slice(at + 1)
  if (!rest.length) return null
  return (
    <section className="block">
      <h2>{t('lvThen')}</h2>
      <ol className="then">
        {rest.map((l, i) => {
          const a = legs[at + i]
          const c = transfer(a, l)
          const dep = l.calls[0]
          return (
            <li key={l.tripId}>
              <p className={`then-change is-${c.state}`}><Icon name={c.state === 'missed' ? 'warn' : 'swap'} size={18} />{c.state === 'missed' ? t('missed') : t('lvThenChange', { s: shortName(a.calls.at(-1)!.name), n: `${c.minutes} min` })}</p>
              <a href={href('/zug', { id: l.tripId, ab: dep.name, an: l.calls.at(-1)!.name })}><TrainName line={l.line} /><Time m={dep.dep} tz={dep.tz} cancelled={l.cancelled} /><b>{shortName(l.calls.at(-1)!.name)}</b><Track now={dep.track} plan={dep.planTrack} /></a>
            </li>
          )
        })}
      </ol>
    </section>
  )
}

/** Hält das Display an. Das kommt der Anzeige am Sperrbildschirm am nächsten, solange es keine echte App gibt. */
function Awake() {
  const t = useT()
  const [on, setOn] = useState(false)
  useEffect(() => {
    if (!on) return
    let lock: WakeLockSentinel | undefined
    let over = false
    const hold = () => { if (document.visibilityState === 'visible') void navigator.wakeLock.request('screen').then((l) => { if (over) void l.release(); else lock = l }).catch(() => setOn(false)) }
    hold()
    document.addEventListener('visibilitychange', hold)
    return () => { over = true; document.removeEventListener('visibilitychange', hold); void lock?.release() }
  }, [on])
  if (!('wakeLock' in navigator)) return null
  return <label className="toggle"><span>{t('lvAwake')}<small>{t('lvAwakeHint')}</small></span><input type="checkbox" role="switch" checked={on} onChange={(e) => setOn(e.target.checked)} /></label>
}

/** Auf der Startseite: die nächste Fahrt als kleine Bordkarte */
export function LiveHome() {
  const t = useT()
  const now = useNow(30_000)
  const journeys = useSyncExternalStore(savedJourneys.subscribe, savedJourneys.get)
  const trains = useSyncExternalStore(savedTrains.subscribe, savedTrains.get)
  const { demo } = useSyncExternalStore(settings.subscribe, settings.get)
  const f = upNext(journeys, trains, now, demo)
  const j = useApi<Journey>(f?.kind === 'reise' ? 'journey' : null, { id: f?.s.id }, 60_000)
  const data = f?.kind === 'reise' ? j.data ?? f.s.journey : undefined
  const leg = data ? tripsOf(data)[stage(data, now)] : undefined
  const id = leg?.tripId ?? (f?.kind === 'zug' ? f.s.id : undefined)
  const x = useApi<Insight>(id ? 'trip' : null, { id }, 30_000)
  const trip = x.data?.trip ?? leg
  if (!f || !trip) return null
  const ab = leg?.calls[0].name ?? (f.kind === 'zug' ? f.s.ab : undefined)
  const an = leg?.calls.at(-1)!.name ?? (f.kind === 'zug' ? f.s.an : undefined)
  if (Date.parse(best((trip.calls.at(-1)!.arr ?? trip.calls.at(-1)!.dep)!)) < now - 30 * 60_000) return null
  return (
    <section>
      <h2 className="list-title">{t('liveNext')}</h2>
      <a className="live-home" href={f.kind === 'reise' ? liveLink({ reise: f.s.id }) : liveLink({ zug: f.s.id, ab, an })}><LivePanel leg={trip} ab={ab} an={an} compact sector={sectorsOf(x.data?.formation, ab ?? '').all} /></a>
    </section>
  )
}
