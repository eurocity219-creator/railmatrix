import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { type Landmark, LANDMARKS } from '../../shared/landmarks.ts'
import type { Insight, Journey, MapTrain, MapTrains, Reach, ReachSpot, Station, TripLeg } from '../../shared/types.ts'
import { MarkSheet } from '../components/AlongLine.tsx'
import { type MapHandle, RailMap, type View } from '../components/RailMap.tsx'
import { Slider, Switch } from '../components/Slider.tsx'
import { StationPicker } from '../components/StationPicker.tsx'
import { BackButton, Delay, IconButton, Segmented, Sheet, Stale, useNow } from '../components/ui.tsx'
import { useApi } from '../lib/api.ts'
import { best, clock, shortName, span } from '../lib/format.ts'
import { type T, useT } from '../lib/i18n.ts'
import { knownJourney } from '../lib/known.ts'
import { ridePath, rides } from '../lib/ride.ts'
import { back, go, href, type Route } from '../lib/router.ts'
import { recentStations, savedStations, settings, store } from '../lib/store.ts'
import { pathOf } from '../lib/track.ts'
import type { BigHandle, MapRoute, StationSpot } from '../map/BigMap.tsx'
import { boardLink } from './BoardPage.tsx'
import { resultsLink } from './Search.tsx'

const BigMap = lazy(() => import('../map/BigMap.tsx'))

/** Ausschnitt auf ein Raster legen, damit kleine Bewegungen dieselbe (zwischengespeicherte) Antwort nutzen. */
function snap(v: View): { box: string; zoom: number } {
  const zoom = Math.max(4, Math.min(11, Math.floor(v.zoom)))
  const step = zoom <= 5 ? 5 : zoom <= 6 ? 3 : zoom <= 7 ? 1.5 : zoom <= 8 ? 0.8 : 0.4
  const lo = (x: number, min: number) => Math.max(min, Math.floor(x / step) * step)
  const hi = (x: number, max: number) => Math.min(max, Math.ceil(x / step) * step)
  return { zoom, box: [lo(v.box[0], -12), lo(v.box[1], 35), hi(v.box[2], 45), hi(v.box[3], 71)].map((n) => +n.toFixed(2)).join(',') }
}
interface Look { ground: 'map' | 'sat'; trains: boolean; stations: boolean; marks: boolean; relief: boolean }
const look = store<Look>('rm.map', { ground: 'map', trains: true, stations: true, marks: true, relief: false })
const webgl = (() => {
  let ok: boolean | undefined
  return () => (ok ??= (() => { try { return !!document.createElement('canvas').getContext('webgl2') } catch { return false } })())
})()
const isDark = () => document.documentElement.dataset.theme === 'dark'

/** Weg einer Reise oder eines Zuges, für die Karte */
function routeOf(legs: Pick<TripLeg, 'calls' | 'polyline'>[], all: boolean): MapRoute {
  return {
    lines: legs.map((l) => ({ path: pathOf(l).path })),
    stops: legs.flatMap((l, n) => l.calls.map((c, i) => ({ at: [c.lon, c.lat] as [number, number], name: shortName(c.name), major: i === 0 || i === l.calls.length - 1, keep: i === 0 ? n === 0 || shortName(legs[n - 1].calls.at(-1)!.name) !== shortName(c.name) : true }))).filter((s) => s.keep && (all || s.major)),
  }
}
function trainAt(legs: Pick<TripLeg, 'calls' | 'polyline'>[], now: number): [number, number] | undefined {
  for (const l of legs) {
    for (let i = 0; i < l.calls.length; i++) {
      const c = l.calls[i]
      const n = l.calls[i + 1]
      const d = c.dep && Date.parse(best(c.dep))
      const a = c.arr && Date.parse(best(c.arr))
      if (a && d && a <= now && d > now) return [c.lon, c.lat]
      const na = n?.arr && Date.parse(best(n.arr))
      if (!d || !na || d > now || na <= now) continue
      const { path } = pathOf(l)
      const at = (x: { lon: number; lat: number }) => path.reduce((b, p, k) => { const e = Math.hypot((p[0] - x.lon) * 0.68, p[1] - x.lat); return e < b.e ? { e, k } : b }, { e: Infinity, k: 0 }).k
      const [i0, i1] = [at(c), at(n)]
      const part = path.slice(i0, Math.max(i1, i0 + 1) + 1)
      let total = 0
      const run = part.map((p, k) => (total += k ? Math.hypot((p[0] - part[k - 1][0]) * 0.68, p[1] - part[k - 1][1]) : 0))
      const goal = total * ((now - d) / (na - d))
      const k = Math.max(1, run.findIndex((r) => r >= goal))
      const f = (goal - run[k - 1]) / (run[k] - run[k - 1] || 1)
      return part[k] ? [part[k - 1][0] + (part[k][0] - part[k - 1][0]) * f, part[k - 1][1] + (part[k][1] - part[k - 1][1]) * f] : part[0]
    }
  }
  return undefined
}

export function MapPage({ ambient, route }: { ambient?: boolean; route?: Route }) {
  const s = useSyncExternalStore(settings.subscribe, settings.get)
  const [fail, setFail] = useState(false)
  // Neben der Liste, im Demomodus und auf alten Geräten genügt die leichte Karte
  if (ambient || s.demo || fail || !webgl()) return <LightMap ambient={ambient} failed={fail} />
  return <Suspense fallback={<div className="page map-page"><p className="map-wait" role="status"><Wait /></p></div>}><FullMap params={route?.params ?? new URLSearchParams()} onFail={() => setFail(true)} /></Suspense>
}
function Wait() { const t = useT(); return <>{t('loading')}</> }

function FullMap({ params, onFail }: { params: URLSearchParams; onFail(): void }) {
  const t = useT()
  const map = useRef<BigHandle>(null)
  const l = useSyncExternalStore(look.subscribe, look.get)
  const set = (x: Partial<Look>) => look.set((o) => ({ ...o, ...x }))
  const [dark, setDark] = useState(isDark)
  useEffect(() => {
    const o = new MutationObserver(() => setDark(isDark()))
    o.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    return () => o.disconnect()
  }, [])
  const [view, setView] = useState<{ box: string; zoom: number }>()
  const [train, setTrain] = useState<MapTrain>()
  const [station, setStation] = useState<StationSpot>()
  const [mark, setMark] = useState<Landmark | undefined>()
  const [layers, setLayers] = useState(false)
  const trip = params.get('zug') ?? undefined
  const journey = params.get('reise') ?? undefined
  const diary = params.get('tagebuch') ?? undefined
  const place = params.get('ort') ?? undefined
  const reachOn = params.get('weit') === '1'
  const focus = !!(trip || journey || diary)
  const live = l.trains && !focus && !reachOn
  const q = useApi<MapTrains>(view && live ? 'trains' : null, view, 60_000)
  const [last, setLast] = useState<MapTrain[]>()
  if (q.data && q.data.trains !== last) setLast(q.data.trains)
  const trains = q.data?.trains ?? last

  const x = useApi<Insight>(trip ? 'trip' : null, { id: trip }, 30_000)
  const jq = useApi<Journey>(journey ? 'journey' : null, { id: journey }, 60_000)
  const mine = useSyncExternalStore(rides.subscribe, rides.get)
  const legs = useMemo<Pick<TripLeg, 'calls' | 'polyline'>[]>(() => {
    if (trip) return x.data ? [x.data.trip] : []
    const j = jq.data ?? (journey ? knownJourney(journey) : undefined)
    return j ? j.legs.filter((k): k is TripLeg => k.type === 'trip') : []
  }, [trip, journey, x.data, jq.data])
  const drawn = useMemo<MapRoute | undefined>(() => {
    if (diary) return { lines: mine.filter((r) => !r.gone && r.path && !r.demo && (diary === '1' || r.dep.startsWith(diary))).map((r) => ({ path: ridePath(r) })), stops: [] }
    return legs.length ? routeOf(legs, !!trip) : undefined
  }, [diary, mine, legs, trip])
  const now = useNow(focus ? 5000 : 60_000)
  const here = useMemo(() => (legs.length ? trainAt(legs, now) : undefined), [legs, now])

  // Wahrzeichen aus einem Link direkt anfliegen
  useEffect(() => {
    const m = LANDMARKS.find((k) => k.id === place)
    if (!m) return
    look.set((o) => ({ ...o, ground: 'sat', relief: true, marks: true }))
    const timer = window.setTimeout(() => map.current?.fly(m.b ? [(m.a[0] + m.b[0]) / 2, (m.a[1] + m.b[1]) / 2] : m.a, m.b ? 11 : 14, true), 1200)
    return () => window.clearTimeout(timer)
  }, [place])

  const [from, setFrom] = useState<Station | undefined>(() => savedStations.get()[0] ?? recentStations.get()[0])
  const [minutes, setMinutes] = useState(180)
  const [picking, setPicking] = useState(false)
  const [spot, setSpot] = useState<ReachSpot>()
  const start = useMemo(() => nextMorning(), [])
  const r = useApi<Reach>(reachOn && from ? 'reach' : null, { at: from && `${from.lat.toFixed(4)},${from.lon.toFixed(4)}`, time: start, minutes: 480 })
  const reach = useMemo(() => (reachOn && from && r.data ? { from: [from.lon, from.lat] as [number, number], limit: Math.min(minutes, r.data.limit), spots: r.data.spots.map((k) => ({ at: [k.lon, k.lat] as [number, number], name: k.name, minutes: k.minutes, change: k.trains })) } : undefined), [reachOn, from, r.data, minutes])
  const max = r.data?.limit ?? 480
  useEffect(() => { if (r.data && minutes > r.data.limit) setMinutes(r.data.limit) }, [r.data, minutes])

  const onView = useCallback((v: View) => {
    const k = snap(v)
    setView((o) => (o?.box === k.box && o.zoom === k.zoom ? o : k))
  }, [])
  const clear = () => { setTrain(undefined); setStation(undefined); setSpot(undefined) }
  const locate = () => navigator.geolocation?.getCurrentPosition((p) => map.current?.fly([p.coords.longitude, p.coords.latitude], 12), () => undefined, { maximumAge: 60_000, timeout: 8000 })
  const lay = useMemo(() => ({ trains: l.trains, stations: l.stations, marks: l.marks, relief: l.relief }), [l.trains, l.stations, l.marks, l.relief])
  return (
    <div className={`page map-page is-big${focus ? ' is-focus' : ''}${l.ground === 'sat' ? ' is-sat' : ''}`}>
      <BigMap ref={map} ground={l.ground} lay={lay} dark={dark} trains={live ? trains : undefined} selected={train?.id} route={drawn} train={here} reach={reach} mark={place} padding={reachOn ? { top: 60, bottom: 260 } : undefined}
        label={t('map')} onView={onView} onFail={onFail}
        onTrain={(k) => { clear(); setTrain(k) }} onStation={(k) => { clear(); setStation(k) }} onMark={(m) => { clear(); setMark(m) }}
        onSpot={(k) => { clear(); setSpot(r.data?.spots.find((y) => y.name === k.name && y.minutes === k.minutes)) }} />
      <div className="map-top">
        {focus || reachOn || place ? <div className="map-back"><BackButton fallback="#/karte" /></div> : null}
        {live ? <p className="map-count" role="status">{q.loading && !trains ? t('mapLoading') : trains ? <><b>{t('mapTrains', { n: trains.length })}</b><span>{t(view && view.zoom < 7 ? 'mapZoom' : 'mapHint')}</span></> : null}</p> : null}
        {focus && x.data ? <p className="map-count"><b>{x.data.trip.line.name}</b><span>{shortName(x.data.trip.origin?.name ?? '')} – {shortName(x.data.trip.destination?.name ?? '')}</span></p> : null}
        <Stale q={live ? q : trip ? x : journey ? jq : r} />
      </div>
      <div className="map-tools">
        <div><IconButton icon="layers" label={t('mapLayers')} onClick={() => setLayers(true)} /><IconButton icon="globe" pressed={l.ground === 'sat'} label={t('groundSat')} onClick={() => set({ ground: l.ground === 'sat' ? 'map' : 'sat' })} /><IconButton icon="mount" pressed={l.relief} label={t('layRelief')} onClick={() => set({ relief: !l.relief })} /></div>
        <div><IconButton icon="plus" label={t('zoomIn')} onClick={() => map.current?.zoom(1)} /><IconButton icon="minus" label={t('zoomOut')} onClick={() => map.current?.zoom(-1)} /></div>
        <div>{focus ? <IconButton icon="full" label={t('route')} onClick={() => map.current?.fit()} /> : <IconButton icon="here" label={t('locate')} onClick={locate} />}<IconButton icon="compass" label={t('north')} onClick={() => map.current?.north()} /></div>
      </div>
      {reachOn ? (
        <ReachCard from={from} minutes={Math.min(minutes, max)} max={max} data={r.data} error={!!r.error} loading={r.loading} start={start} spot={spot} onMinutes={setMinutes} onPick={() => setPicking(true)} onClose={() => (back('#/karte'))} t={t} />
      ) : train ? (
        <section className="map-card" aria-live="polite">
          <span className={`train-name mode-${train.mode} is-large`}>{train.name}</span>
          <div className="map-card-text">
            <b>{shortName(train.from)} – {shortName(train.to)}</b>
            <span>{clock(train.dep, train.tz)} – {clock(train.arr, train.tz)}</span>
            <Delay minutes={train.live ? train.delay : undefined} live={train.live} />
          </div>
          <a className="button" href={href('/zug', { id: train.id })}>{t('openTrain')}</a>
          <IconButton icon="close" label={t('close')} onClick={clear} />
        </section>
      ) : station ? (
        <section className="map-card" aria-live="polite">
          <div className="map-card-text"><b>{station.name}</b></div>
          <a className="button" href={boardLink({ id: `stop:${station.at[1]},${station.at[0]}`, name: station.name, lat: station.at[1], lon: station.at[0] })}>{t('openBoard')}</a>
          <IconButton icon="close" label={t('close')} onClick={clear} />
        </section>
      ) : focus ? null : (
        <div className="map-foot">
          {live ? <ul className="map-legend" aria-hidden="true"><li className="is-good">{t('legendGood')}</li><li className="is-late">{t('legendLate')}</li><li className="is-plan">{t('legendPlan')}</li></ul> : null}
          <button type="button" className="button is-reach" onClick={() => go(href('/karte', { weit: true }))}>{t('reach')}</button>
        </div>
      )}
      {layers ? (
        <Sheet title={t('mapLayers')} onClose={() => setLayers(false)}>
          <Segmented value={l.ground} label={t('mapLayers')} options={[['map', t('groundMap')], ['sat', t('groundSat')]]} onChange={(ground) => set({ ground })} />
          <div className="switches">
            <Switch on={l.trains} label={t('layTrains')} onChange={(trains) => set({ trains })} />
            <Switch on={l.stations} label={t('layStations')} onChange={(stations) => set({ stations })} />
            <Switch on={l.marks} label={t('layMarks')} onChange={(marks) => set({ marks })} />
            <Switch on={l.relief} label={t('layRelief')} onChange={(relief) => set({ relief })} />
          </div>
        </Sheet>
      ) : null}
      {mark ? <MarkSheet m={mark} onClose={() => setMark(undefined)} onView={() => { set({ ground: 'sat', relief: true }); map.current?.fly(mark.b ? [(mark.a[0] + mark.b[0]) / 2, (mark.a[1] + mark.b[1]) / 2] : mark.a, mark.b ? 11 : 14, true); setMark(undefined) }} /> : null}
      {picking ? <StationPicker stopsOnly title={t('reachPick')} hint={t('fromHint')} onClose={() => setPicking(false)} onPick={(k: Station) => { setFrom(k); setSpot(undefined); setPicking(false) }} /> : null}
    </div>
  )
}

/** Nächster Werktag-Morgen um 8 Uhr: Nachts käme man von nirgendwo weit. */
function nextMorning(): string {
  const d = new Date()
  if (d.getHours() >= 6 && d.getHours() < 15) return new Date(Math.floor(d.getTime() / 900_000) * 900_000).toISOString()
  if (d.getHours() >= 15) d.setDate(d.getDate() + 1)
  d.setHours(8, 0, 0, 0)
  return d.toISOString()
}
function ReachCard({ from, minutes, max, data, error, loading, start, spot, onMinutes, onPick, onClose, t }: { from?: Station; minutes: number; max: number; data?: Reach; error: boolean; loading: boolean; start: string; spot?: ReachSpot; onMinutes(n: number): void; onPick(): void; onClose(): void; t: T }) {
  const n = data?.spots.filter((s) => s.minutes <= minutes).length ?? 0
  const hours = Array.from({ length: Math.floor(max / 60) }, (_, i): [number, string] => [(i + 1) * 60, `${i + 1} h`])
  return (
    <section className="map-card is-reach" aria-live="polite">
      <header><b>{t('reach')}</b><IconButton icon="close" label={t('close')} onClick={onClose} /></header>
      <button type="button" className="reach-from" onClick={onPick}><span>{t('reachFrom')}</span><b>{from?.name ?? t('reachPick')}</b></button>
      {from ? <>
        <p className="reach-time"><b>{span(minutes, t)}</b><span>{error ? t('errUpstream') : loading && !data ? t('loading') : t('reachCount', { n })}</span></p>
        <Slider value={minutes} min={Math.min(30, max)} max={max} step={15} label={t('reach')} text={span(minutes, t)} marks={hours} onChange={onMinutes} />
        {spot ? <p className="reach-spot"><b>{spot.name}</b><span>{t('reachIn', { n: span(spot.minutes, t) })}</span><a href={resultsLink(from, { id: `stop:${spot.lat},${spot.lon}`, name: spot.name, lat: spot.lat, lon: spot.lon, kind: 'stop' }, { time: start })}>{t('reachGo')}</a></p> : <p className="block-sub">{t('reachHint', { t: clock(start) })}</p>}
      </> : null}
      <p className="block-sub">{data && data.limit < 480 ? `${t('reachMax', { n: span(data.limit, t) })} ` : ''}<a href="https://www.chronotrains.com" target="_blank" rel="noreferrer">{t('chronotrains')}</a></p>
    </section>
  )
}

function LightMap({ ambient, failed }: { ambient?: boolean; failed?: boolean }) {
  const t = useT()
  const map = useRef<MapHandle>(null)
  const [view, setView] = useState<{ box: string; zoom: number }>()
  const [train, setTrain] = useState<MapTrain>()
  const q = useApi<MapTrains>(view ? 'trains' : null, view, 60_000)
  const [last, setLast] = useState<MapTrain[]>()
  if (q.data && q.data.trains !== last) setLast(q.data.trains)
  const trains = q.data?.trains ?? last
  return (
    <div className={`page map-page${ambient ? ' is-ambient' : ''}`}>
      <RailMap ref={map} trains={trains} selected={train?.id} onSelect={setTrain} label={`${t('map')}: ${t('mapTrains', { n: trains?.length ?? 0 })}`} onView={(v) => {
        const s = snap(v)
        setView((o) => (o?.box === s.box && o.zoom === s.zoom ? o : s))
      }} />
      <div className="map-top">
        <p className="map-count" role="status">{q.loading && !trains ? t('mapLoading') : trains ? <><b>{t('mapTrains', { n: trains.length })}</b><span>{t(view && view.zoom < 7 ? 'mapZoom' : 'mapHint')}</span></> : null}</p>
        {failed ? <p className="stale">{t('mapFail')}</p> : null}
        <Stale q={q} />
        {q.error && !q.data ? <p className="stale" role="alert">{t(q.error.code === 'offline' ? 'errOffline' : q.error.code === 'timeout' ? 'errTimeout' : q.error.code === 'busy' ? 'errBusy' : 'errUpstream')} <button type="button" onClick={q.reload}>{t('retry')}</button></p> : null}
      </div>
      <div className="map-zoom">
        <IconButton icon="plus" label={t('zoomIn')} onClick={() => map.current?.zoom(1.7)} />
        <IconButton icon="minus" label={t('zoomOut')} onClick={() => map.current?.zoom(1 / 1.7)} />
      </div>
      {train ? (
        <section className="map-card" aria-live="polite">
          <span className={`train-name mode-${train.mode} is-large`}>{train.name}</span>
          <div className="map-card-text">
            <b>{shortName(train.from)} – {shortName(train.to)}</b>
            <span>{clock(train.dep, train.tz)} – {clock(train.arr, train.tz)}</span>
            <Delay minutes={train.live ? train.delay : undefined} live={train.live} />
          </div>
          <a className="button" href={href('/zug', { id: train.id })}>{t('openTrain')}</a>
          <IconButton icon="close" label={t('close')} onClick={() => setTrain(undefined)} />
        </section>
      ) : (
        <ul className="map-legend" aria-hidden="true"><li className="is-good">{t('legendGood')}</li><li className="is-late">{t('legendLate')}</li><li className="is-plan">{t('legendPlan')}</li></ul>
      )}
    </div>
  )
}
