import { useSyncExternalStore } from 'react'
import type { Coverage, SourceStatus } from '../../shared/types.ts'
import { Icon } from '../components/icons.tsx'
import { BackButton, Problem } from '../components/ui.tsx'
import { useApi } from '../lib/api.ts'
import { type Key, type T, useT } from '../lib/i18n.ts'
import { settings } from '../lib/store.ts'

const GIVES: Record<string, Key> = { routes: 'gRoutes', timetable: 'gTimetable', realtime: 'gRealtime', notices: 'gNotices', reasons: 'gReasons', tracks: 'gTracks', load: 'gLoad', formation: 'gFormation', vehicles: 'gVehicles' }

/** Name, Adresse, wofür, Lizenz */
const MAPS: [string, string, Key, string][] = [
  ['OpenStreetMap, OpenFreeMap', 'https://openfreemap.org/', 'mapsTiles', 'ODbL'],
  ['Sentinel-2 cloudless, EOX', 'https://s2maps.eu/', 'mapsSat', 'CC BY-NC-SA 4.0'],
  ['basemap.at', 'https://basemap.at/', 'mapsAt', 'CC BY 4.0'],
  ['swisstopo SWISSIMAGE', 'https://www.swisstopo.admin.ch/de/orthobilder-swissimage-10-cm', 'mapsCh', '© swisstopo'],
  ['Terrain Tiles', 'https://registry.opendata.aws/terrain-tiles/', 'mapsDem', 'Open Data'],
  ['Wikimedia Commons, Wikipedia', 'https://commons.wikimedia.org/', 'mapsPhoto', 'CC'],
  ['trainline-eu/stations', 'https://github.com/trainline-eu/stations', 'mapsStations', 'ODbL'],
]

export function DataPage() {
  const t = useT()
  const s = useSyncExternalStore(settings.subscribe, settings.get)
  const q = useApi<SourceStatus[]>(s.demo ? null : 'sources', {}, 60_000)
  return (
    <div className="page data-page">
      <header className="bar is-blue"><BackButton /><h1 className="bar-title"><b>{t('stData')}</b></h1></header>
      <div className="gutter">
        <section className="block">
          <h2>{t('dataTitle')}</h2>
          <p>{t('dataIntro')}</p>
          {s.demo ? <p className="hint"><Icon name="info" size={18} />{t('demoBanner')}</p> : null}
          {q.error && !q.data ? <Problem error={q.error} retry={q.reload} /> : null}
          <ul className="source-list">
            {(q.data ?? []).map((x) => (
              <li key={x.id} className={`is-${x.state}`}>
                <a href={x.url} target="_blank" rel="noreferrer"><b>{x.name}</b><abbr className="country">{x.area}</abbr></a>
                <span className="source-state">{t(x.state === 'ok' ? 'stateOk' : x.state === 'error' ? 'stateError' : 'stateOff')}{x.state === 'ok' && x.ms !== undefined ? ` (${x.ms} ms)` : ''}</span>
                <small>{x.gives.map((g) => t(GIVES[g])).join(', ')}</small>
              </li>
            ))}
          </ul>
          {q.loading && !q.data ? <p role="status">{t('stateTest')}</p> : null}
        </section>
        <Cover t={t} on={!s.demo} />
        <section className="block"><h2>{t('limits')}</h2><ul className="plain"><li>{t('limit1')}</li><li>{t('limit2')}</li><li>{t('limit3')}</li></ul></section>
        <section className="block">
          <h2>{t('mapsTitle')}</h2>
          <ul className="source-list is-plain">{MAPS.map(([name, url, what, licence]) => <li key={name}><a href={url} target="_blank" rel="noreferrer"><b>{name}</b></a><span className="source-state">{licence}</span><small>{t(what)}</small></li>)}</ul>
        </section>
      </div>
    </div>
  )
}

function Cover({ t, on }: { t: T; on: boolean }) {
  const q = useApi<Coverage[]>(on ? 'coverage' : null)
  const lang = useSyncExternalStore(settings.subscribe, settings.get).lang
  const land = new Intl.DisplayNames([lang], { type: 'region' })
  if (!on) return null
  return (
    <section className="block">
      <h2>{t('coverTitle')}</h2>
      <p>{t('coverText')}</p>
      {q.loading && !q.data ? <p role="status">{t('stateTest')}</p> : null}
      <ul className="cover">
        {q.data?.map((c) => {
          const p = c.soon ? Math.round((c.live / c.soon) * 100) : 0
          return (
            <li key={c.country}>
              <abbr className="country">{c.country}</abbr>
              <span><b>{land.of(c.country)}</b><small>{c.station}{c.operators.length ? `: ${c.operators.slice(0, 3).join(', ')}` : ''}</small></span>
              {!c.checked ? <span className="share is-none">{t('coverNone')}</span> : p ? <span className="share" title={t('coverTrains', { a: c.live, b: c.soon })}>{p} %<i style={{ '--p': `${p}%` } as React.CSSProperties} /></span> : <span className="share is-none">{t('coverNoLive')}</span>}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
