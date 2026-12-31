import { useSyncExternalStore } from 'react'
import type { Coverage, SourceStatus } from '../../shared/types.ts'
import { Icon } from '../components/icons.tsx'
import { BackButton, Problem, Segmented } from '../components/ui.tsx'
import { useApi } from '../lib/api.ts'
import { type Key, type T, useT } from '../lib/i18n.ts'
import { settings } from '../lib/store.ts'
import { hush } from '../lib/touch.ts'

const GIVES: Record<string, Key> = { routes: 'gRoutes', timetable: 'gTimetable', realtime: 'gRealtime', notices: 'gNotices', reasons: 'gReasons', tracks: 'gTracks', load: 'gLoad', formation: 'gFormation', vehicles: 'gVehicles' }
const STATIC = import.meta.env.VITE_DEMO_ONLY === '1'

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
  const standalone = typeof matchMedia !== 'undefined' && matchMedia('(display-mode: standalone)').matches
  return (
    <div className="page data-page">
      <header className="bar is-blue"><BackButton /><h1 className="bar-title"><b>{t('settings')}</b></h1></header>
      <div className="gutter">
        <section className="block">
          <div className="option"><h2>{t('theme')}</h2><Segmented label={t('theme')} value={s.theme} options={[['auto', t('themeAuto')], ['light', t('themeLight')], ['dark', t('themeDark')]]} onChange={(theme) => settings.set((o) => ({ ...o, theme }))} /></div>
          <div className="option"><h2>{t('language')}</h2><Segmented label={t('language')} value={s.lang} options={[['de', 'Deutsch'], ['en', 'English']]} onChange={(lang) => settings.set((o) => ({ ...o, lang }))} /></div>
          <label className="toggle"><span>{t('passOn')}<small>{t('passText')} <a href="https://www.interrail.com/en-int/plan-your-trip/tips-and-tricks/trains-europe/railway-companies" target="_blank" rel="noreferrer">{t('passList')}</a></small></span><input type="checkbox" role="switch" checked={!!s.pass} onChange={(e) => settings.set((o) => ({ ...o, pass: e.target.checked }))} /></label>
          <label className="toggle"><span>{t('buzzOn')}<small>{t('buzzText')}</small></span><input type="checkbox" role="switch" checked={!s.still} onChange={(e) => { hush(!e.target.checked); settings.set((o) => ({ ...o, still: !e.target.checked || undefined })) }} /></label>
          {STATIC ? null : <label className="toggle"><span>{t('demoOn')}<small>{t('demoText')}</small></span><input type="checkbox" role="switch" checked={s.demo} onChange={(e) => settings.set((o) => ({ ...o, demo: e.target.checked }))} /></label>}
        </section>
        {standalone ? null : <section className="block"><h2>{t('install')}</h2><p>{t('installText')}</p></section>}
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
        <section className="block"><h2>{t('privacy')}</h2><ul className="plain"><li>{t('privacy1')}</li><li>{t('privacy2')}</li><li>{t('privacy3')}</li></ul></section>
        <section className="block">
          <h2>{t('about')}</h2>
          <p>{t('aboutText')}</p>
          <p className="links">
            <a href="https://github.com/eurocity219-creator/railmatrix" target="_blank" rel="noreferrer">{t('code')}</a>
            <a href="https://transitous.org/sources/" target="_blank" rel="noreferrer">{t('attribution')}</a>
            <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap</a>
            <a href="https://www.naturalearthdata.com/" target="_blank" rel="noreferrer">Natural Earth</a>
          </p>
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
