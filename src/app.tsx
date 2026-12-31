import { Component, type ReactNode, useEffect, useSyncExternalStore } from 'react'
import { Icon, type IconName, Logo } from './components/icons.tsx'
import { type Key, useT } from './lib/i18n.ts'
import { isList, type Route, useListRoute, useRoute, useTrail } from './lib/router.ts'
import { settings } from './lib/store.ts'
import { BoardPage } from './pages/BoardPage.tsx'
import { DataPage } from './pages/DataPage.tsx'
import { HelpPage } from './pages/Help.tsx'
import { IdeasPage } from './pages/Ideas.tsx'
import { JourneyPage } from './pages/JourneyPage.tsx'
import { LivePage } from './pages/Live.tsx'
import { MapPage } from './pages/MapPage.tsx'
import { ResultsPage } from './pages/Results.tsx'
import { SavedPage } from './pages/Saved.tsx'
import { SearchPage } from './pages/Search.tsx'
import { SettingsPage } from './pages/Settings.tsx'
import { TrainPage } from './pages/Train.tsx'

const wideQuery = matchMedia('(min-width: 1000px)')
const useWide = () => useSyncExternalStore((fn) => { wideQuery.addEventListener('change', fn); return () => wideQuery.removeEventListener('change', fn) }, () => wideQuery.matches)

const TABS: [path: string, icon: IconName, label: Key][] = [['/', 'search', 'search'], ['/bahnhof', 'board', 'station'], ['/karte', 'map', 'map'], ['/gemerkt', 'save', 'saved']]
const tabOf = (r: Route, list: Route) => {
  const p = isList(r.path) || r.path === '/karte' ? r.path : /^\/(daten|einstellungen|hilfe)$/.test(r.path) ? '' : list.path
  return p === '/verbindungen' ? '/' : p
}

function List({ route, detail, wide }: { route: Route; detail?: Route; wide: boolean }) {
  const trail = useTrail()
  // Ein Zug aus einer Reise: Links bleibt die Reise markiert
  const active = (detail?.path === '/zug' && trail && route.path === '/verbindungen' ? trail : detail)?.params.get('id') ?? undefined
  switch (route.path) {
    case '/verbindungen': return !route.params.get('von') || !route.params.get('nach') ? <SearchPage wide={wide} /> : <ResultsPage key={route.full} route={route} active={active} />
    case '/bahnhof': return <BoardPage key={route.params.get('id') ?? ''} route={route} active={active} />
    case '/gemerkt': return <SavedPage />
    default: return <SearchPage wide={wide} />
  }
}
function Detail({ route }: { route: Route }) {
  switch (route.path) {
    case '/reise': return <JourneyPage key={route.params.get('id')} route={route} />
    case '/zug': return <TrainPage key={route.params.get('id')} route={route} />
    case '/live': return <LivePage route={route} />
    case '/ideen': return <IdeasPage route={route} />
    case '/einstellungen': return <SettingsPage />
    case '/hilfe': return <HelpPage />
    case '/daten': return <DataPage />
    case '/karte': return <MapPage key={mapKey(route)} route={route} />
    default: return <Lost />
  }
}

/** Zug, Reise, Tagebuch und Reichweite sind jeweils eine eigene Karte */
const mapKey = (r: Route) => ['zug', 'reise', 'tagebuch', 'weit', 'ort'].map((k) => r.params.get(k)).find(Boolean) ?? 'live'

export function App() {
  const t = useT()
  const s = useSyncExternalStore(settings.subscribe, settings.get)
  const route = useRoute()
  const list = useListRoute()
  const wide = useWide()
  useEffect(() => {
    const dark = matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const theme = s.theme === 'auto' ? (dark.matches ? 'dark' : 'light') : s.theme
      document.documentElement.dataset.theme = theme
      document.documentElement.lang = s.lang
      document.querySelector('meta[name=theme-color]')?.setAttribute('content', theme === 'dark' ? '#0A2C86' : '#003399')
    }
    apply()
    dark.addEventListener('change', apply)
    return () => dark.removeEventListener('change', apply)
  }, [s.theme, s.lang])
  useEffect(() => {
    const p = route.params
    const label = route.path === '/verbindungen' && p.get('vonName') ? `${p.get('vonName')} – ${p.get('nachName')}` : route.path === '/bahnhof' && p.get('name') ? p.get('name')! : route.path === '/karte' ? t('map') : route.path === '/gemerkt' ? t('saved') : ''
    document.title = label ? `${label} | RailMatrix` : 'RailMatrix'
  }, [route, t])

  const tab = tabOf(route, list)
  const nav = (
    <nav className="tabs" aria-label="RailMatrix">
      {TABS.map(([path, icon, label]) => (
        <a key={path} href={`#${path}`} aria-current={tab === path ? 'page' : undefined}><Icon name={icon} fill={icon === 'save' && tab === path} /><span>{t(label)}</span></a>
      ))}
    </nav>
  )
  const listing = isList(route.path)
  const demo = s.demo ? (
    <p className="demo-banner"><span>{t('demoBanner')}</span>{import.meta.env.VITE_DEMO_ONLY === '1' ? null : <button type="button" onClick={() => settings.set((o) => ({ ...o, demo: false }))}>{t('demoOff')}</button>}</p>
  ) : null
  if (wide)
    return (
      <div className={`shell is-wide${route.path === '/karte' ? ' is-map' : ''}`}>
        <header className="topbar"><a className="brand" href="#/"><Logo size={30} /><b>RailMatrix</b></a>{nav}<a className="icon-button" href="#/einstellungen" aria-label={t('settings')} aria-current={route.path === '/einstellungen' ? 'page' : undefined}><Icon name="gear" /></a></header>
        {demo}
        {route.path === '/karte' ? <main className="pane is-full"><MapPage key={mapKey(route)} route={route} /></main> : (
          <>
            <aside className="pane is-list"><Guard key={guardKey(listing ? route : list)}><List route={listing ? route : list} detail={listing ? undefined : route} wide /></Guard></aside>
            <main className="pane is-detail"><Guard key={listing ? 'map' : route.full}>{listing ? <MapPage ambient /> : <Detail route={route} />}</Guard></main>
          </>
        )}
      </div>
    )
  return (
    <div className={`shell${route.path === '/karte' && mapKey(route) !== 'live' ? ' is-focus' : ''}`}>
      {demo}
      <main><Guard key={guardKey(route)}>{listing ? <List route={route} wide={false} /> : <Detail route={route} />}</Guard></main>
      {nav}
    </div>
  )
}

/** Ein Fehler in einer Ansicht darf nicht die ganze App mitnehmen. */
class Guard extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? <Broken retry={() => this.setState({ failed: false })} /> : this.props.children
  }
}
/** Die Tafel bleibt stehen, wenn man nur Filter oder Uhrzeit ändert. Sonst verliert man beim Tippen den Fokus. */
const guardKey = (r: Route) => (r.path === '/gemerkt' ? r.path : r.path === '/bahnhof' ? `${r.path}|${r.params.get('id')}` : r.full)
function Lost() {
  const t = useT()
  return <div className="problem" role="alert"><Icon name="warn" size={28} /><p>{t('errPage')}</p><a className="button" href="#/">{t('search')}</a></div>
}
function Broken({ retry }: { retry(): void }) {
  const t = useT()
  return <div className="problem" role="alert"><Icon name="warn" size={28} /><p>{t('errUpstream')}</p><div className="row-gap"><button type="button" className="button" onClick={retry}>{t('retry')}</button><a className="button is-quiet" href="#/">{t('search')}</a></div></div>
}
