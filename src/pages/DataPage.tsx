import { useSyncExternalStore } from 'react'
import type { SourceStatus } from '../../shared/types.ts'
import { Icon } from '../components/icons.tsx'
import { BackButton, Problem, Segmented } from '../components/ui.tsx'
import { useApi } from '../lib/api.ts'
import { type Key, useT } from '../lib/i18n.ts'
import { settings } from '../lib/store.ts'

const GIVES: Record<string, Key> = { routes: 'gRoutes', timetable: 'gTimetable', realtime: 'gRealtime', notices: 'gNotices', reasons: 'gReasons', tracks: 'gTracks', load: 'gLoad', formation: 'gFormation', vehicles: 'gVehicles' }
const STATIC = import.meta.env.VITE_DEMO_ONLY === '1'

export function DataPage() {
  const t = useT()
  const s = useSyncExternalStore(settings.subscribe, settings.get)
  const q = useApi<SourceStatus[]>(s.demo ? null : 'sources', {}, 60_000)
  const standalone = typeof matchMedia !== 'undefined' && matchMedia('(display-mode: standalone)').matches
  return (
    <div className="page data-page">
      <header className="bar is-yellow"><BackButton /><h1 className="bar-title"><b>{t('settings')}</b></h1></header>
      <div className="gutter">
        <section className="block">
          <div className="option"><h2>{t('theme')}</h2><Segmented label={t('theme')} value={s.theme} options={[['auto', t('themeAuto')], ['light', t('themeLight')], ['dark', t('themeDark')]]} onChange={(theme) => settings.set((o) => ({ ...o, theme }))} /></div>
          <div className="option"><h2>{t('language')}</h2><Segmented label={t('language')} value={s.lang} options={[['de', 'Deutsch'], ['en', 'English']]} onChange={(lang) => settings.set((o) => ({ ...o, lang }))} /></div>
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
        <section className="block"><h2>{t('limits')}</h2><ul className="plain"><li>{t('limit1')}</li><li>{t('limit2')}</li><li>{t('limit3')}</li></ul></section>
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
