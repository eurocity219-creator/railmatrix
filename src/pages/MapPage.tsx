import { useRef, useState } from 'react'
import type { MapTrain, MapTrains } from '../../shared/types.ts'
import { type MapHandle, RailMap, type View } from '../components/RailMap.tsx'
import { Delay, IconButton, Stale } from '../components/ui.tsx'
import { useApi } from '../lib/api.ts'
import { clock, shortName } from '../lib/format.ts'
import { useT } from '../lib/i18n.ts'
import { href } from '../lib/router.ts'

/** Ausschnitt auf ein Raster legen, damit kleine Bewegungen dieselbe (zwischengespeicherte) Antwort nutzen. */
function snap(v: View): { box: string; zoom: number } {
  const zoom = Math.max(4, Math.min(11, Math.floor(v.zoom)))
  const step = zoom <= 5 ? 5 : zoom <= 6 ? 3 : zoom <= 7 ? 1.5 : zoom <= 8 ? 0.8 : 0.4
  const lo = (x: number, min: number) => Math.max(min, Math.floor(x / step) * step)
  const hi = (x: number, max: number) => Math.min(max, Math.ceil(x / step) * step)
  return { zoom, box: [lo(v.box[0], -12), lo(v.box[1], 35), hi(v.box[2], 45), hi(v.box[3], 71)].map((n) => +n.toFixed(2)).join(',') }
}

export function MapPage({ ambient }: { ambient?: boolean }) {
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
            <b>{shortName(train.from)} <span aria-hidden="true">–</span> {shortName(train.to)}</b>
            <span>{clock(train.dep, train.tz)} <span aria-hidden="true">–</span> {clock(train.arr, train.tz)}</span>
            <Delay minutes={train.live ? train.delay : undefined} live={train.live} />
          </div>
          <a className="button" href={href('/zug', { id: train.id })}>{t('openTrain')}</a>
          <IconButton icon="close" label={t('close')} onClick={() => setTrain(undefined)} />
        </section>
      ) : (
        <ul className="map-legend" aria-hidden="true"><li className="is-live">{t('legendLive')}</li><li className="is-plan">{t('legendPlan')}</li><li className="is-late">{t('legendLate')}</li></ul>
      )}
    </div>
  )
}
