import { useEffect, useState, useSyncExternalStore } from 'react'
import type { Station } from '../../shared/types.ts'
import { Icon, Logo } from '../components/icons.tsx'
import { Scene } from '../components/Scene.tsx'
import { StationPicker } from '../components/StationPicker.tsx'
import { IconButton, Segmented } from '../components/ui.tsx'
import { OptionsSheet, countOptions } from '../components/Options.tsx'
import { fromLocalInput, shortName, toLocalInput } from '../lib/format.ts'
import { useT } from '../lib/i18n.ts'
import { go, href } from '../lib/router.ts'
import { draft, NO_OPTIONS, type Options, type Recent, recents, remember, revisit, settings } from '../lib/store.ts'
import { LiveHome } from './Live.tsx'
import { UpcomingTrips } from './Saved.tsx'

const spot = (s: Station) => (s.lat || s.lon ? `${s.lat.toFixed(4)},${s.lon.toFixed(4)}` : undefined)
export function resultsLink(from: Station, to: Station, opts: { via?: Station; time?: string; arrive?: boolean; options?: Options; rescue?: boolean } = {}): string {
  const o = opts.options ?? NO_OPTIONS
  return href('/verbindungen', {
    von: from.id, vonName: from.name, nach: to.id, nachName: to.name, ueber: opts.via?.id, ueberName: opts.via?.name, zeit: opts.time, an: opts.arrive,
    mittel: o.modes.join(','), max: o.max, puffer: o.buffer || undefined, rolli: o.wheelchair, rad: o.bike, frei: o.nores,
    vonOrt: spot(from), nachOrt: spot(to), rettung: opts.rescue,
  })
}
const S = (id: string, name: string, lat: number, lon: number, country: string): Station => ({ id: `stop:${id}`, name, lat, lon, country, kind: 'stop' })
/** Beispiele nutzen Name und Lage, die Kennung schlägt der Server nach. */
const PLACES = {
  wien: S('48.18510,16.37780', 'Wien Hbf', 48.1851, 16.3778, 'AT'), muenchen: S('48.14020,11.56000', 'München Hbf', 48.1402, 11.56, 'DE'), zuerich: S('47.37820,8.54020', 'Zürich HB', 47.3782, 8.5402, 'CH'),
  paris: S('48.87670,2.35920', 'Paris Est', 48.8767, 2.3592, 'FR'), berlin: S('52.52510,13.36940', 'Berlin Hbf', 52.5251, 13.3694, 'DE'), prag: S('50.08300,14.43540', 'Praha hl.n.', 50.083, 14.4354, 'CZ'),
  venedig: S('45.44100,12.32100', 'Venezia Santa Lucia', 45.441, 12.321, 'IT'), amsterdam: S('52.37910,4.90030', 'Amsterdam Centraal', 52.3791, 4.9003, 'NL'),
}
const SAMPLES: Recent[] = [
  { from: PLACES.wien, to: PLACES.muenchen }, { from: PLACES.wien, to: PLACES.venedig }, { from: PLACES.muenchen, to: PLACES.paris }, { from: PLACES.prag, to: PLACES.berlin }, { from: PLACES.zuerich, to: PLACES.amsterdam },
]

export function SearchPage({ wide }: { wide: boolean }) {
  const t = useT()
  const d = useSyncExternalStore(draft.subscribe, draft.get)
  const history = useSyncExternalStore(recents.subscribe, recents.get)
  const [pick, setPick] = useState<'from' | 'to' | 'via' | null>(null)
  const [stranded, setStranded] = useState<'from' | 'to' | null>(null)
  const [lost, setLost] = useState<Station>()
  const [when, setWhen] = useState<'now' | 'depart' | 'arrive'>(revisit.time ? (revisit.arrive ? 'arrive' : 'depart') : 'now')
  const [clock, setClock] = useState(() => toLocalInput(revisit.time ? Date.parse(revisit.time) : Date.now()))
  const [options, showOptions] = useState(false)
  const count = countOptions(d.options) + (d.via ? 1 : 0)
  const s = settings.get()

  // Einmal übernommen reicht, beim nächsten Besuch gilt wieder "Jetzt"
  useEffect(() => { revisit.time = undefined }, [])

  const search = () => {
    if (!d.from) return setPick('from')
    if (!d.to) return setPick('to')
    remember({ from: d.from, to: d.to, via: d.via })
    go(resultsLink(d.from, d.to, { via: d.via, options: d.options, time: when === 'now' ? undefined : new Date(fromLocalInput(clock.date, clock.time)).toISOString(), arrive: when === 'arrive' }))
  }
  const picked = (st: Station) => {
    const which = pick!
    draft.set((o) => ({ ...o, [which]: st }))
    setPick(which === 'from' && !d.to ? 'to' : null)
  }
  const field = (which: 'from' | 'to', label: string, hint: string) => (
    <button type="button" className="route-field" onClick={() => setPick(which)}>
      <span className="route-label">{label}</span>
      <span className={d[which] ? 'route-value' : 'route-value is-empty'}>{d[which]?.name ?? hint}</span>
    </button>
  )
  return (
    <div className="page search-page">
      <section className="hero">
        <Scene />
        {wide ? null : (
          <header className="masthead">
            <Logo /><b>RailMatrix</b>
            <a className="icon-button" href="#/einstellungen" aria-label={t('settings')}><Icon name="gear" /></a>
          </header>
        )}
        <h1>{t('toHint')}</h1>
      </section>
      <form className="finder" onSubmit={(e) => { e.preventDefault(); search() }}>
        <div className="route-box">
          {field('from', t('from'), t('fromHint'))}
          {field('to', t('to'), t('toHint'))}
          <span className="swap"><IconButton icon="swap" label={t('swap')} onClick={() => draft.set((o) => ({ ...o, from: o.to, to: o.from }))} /></span>
        </div>
        {d.via ? <p className="via-note"><span>{t('via')}</span> <b>{d.via.name}</b><button type="button" onClick={() => draft.set((o) => ({ ...o, via: undefined }))} aria-label={`${t('via')}: ${t('remove')}`}><Icon name="close" size={16} /></button></p> : null}
        <div className="when">
          <Segmented label={t('time')} value={when} onChange={(v) => { setWhen(v); if (v !== 'now' && when === 'now') setClock(toLocalInput(Date.now())) }} options={[['now', t('now')], ['depart', t('depart')], ['arrive', t('arrive')]]} />
          <button type="button" className={`options-button${count ? ' is-on' : ''}`} onClick={() => showOptions(true)}><Icon name="options" size={20} /><span>{count ? t('optionsOn', { n: count }) : t('options')}</span></button>
        </div>
        {when !== 'now' ? (
          <div className="when-fields">
            <input type="date" aria-label={t('date')} value={clock.date} onChange={(e) => e.target.value && setClock((c) => ({ ...c, date: e.target.value }))} />
            <input type="time" aria-label={t('time')} value={clock.time} onChange={(e) => e.target.value && setClock((c) => ({ ...c, time: e.target.value }))} />
          </div>
        ) : null}
        <button type="submit" className="button is-main">{t('find')}</button>
      </form>

      <div className="gutter">
        <LiveHome />
        <a className="ideas-door" href="#/ideen"><span><b>{t('idTitle')}</b><small>{t('idText')}</small></span><Icon name="spark" size={34} /></a>
        <button type="button" className="rescue" onClick={() => setStranded('from')}><Icon name="here" size={26} /><span><b>{t('stranded')}</b><small>{t('strandedText')}</small></span><Icon name="next" size={18} /></button>
        <UpcomingTrips />
        <section>
          <h2 className="list-title">{t(history.length ? 'recent' : 'tryOut')}</h2>
          <ul className="route-list">
            {(history.length ? history : SAMPLES).map((r) => (
              <li key={r.from.id + r.to.id + (r.via?.id ?? '')}>
                <a href={resultsLink(r.from, r.to, { via: r.via, options: d.options })} onClick={() => { draft.set((o) => ({ ...o, from: r.from, to: r.to, via: r.via })); remember(r) }}>
                  <span className="route-ends"><b>{shortName(r.from.name)}</b><b>{shortName(r.to.name)}</b></span>
                  {r.via ? <small>{t('viaList', { s: shortName(r.via.name) })}</small> : null}
                  <Icon name="next" size={18} />
                </a>
              </li>
            ))}
          </ul>
        </section>
        <p className="quiet-link"><a href="#/hilfe">{t('stHelp')}</a>{s.demo ? null : <> <a href="#/daten">{t('dataTitle')}</a></>}</p>
      </div>

      {pick ? <StationPicker key={pick} title={t(pick)} hint={t(pick === 'from' ? 'fromHint' : pick === 'to' ? 'toHint' : 'viaHint')} stopsOnly={pick === 'via'} onPick={picked} onClose={() => setPick(null)} /> : null}
      {stranded ? <StationPicker key={stranded} title={t(stranded)} hint={t(stranded === 'from' ? 'fromHint' : 'toHint')} onClose={() => setStranded(null)} onPick={(st) => {
        if (stranded === 'from') {
          setLost(st)
          return setStranded('to')
        }
        setStranded(null)
        go(resultsLink(lost!, st, { rescue: true }))
      }} /> : null}
      {options ? <OptionsSheet value={d.options} via={d.via} onVia={() => { showOptions(false); setPick('via') }} onClearVia={() => draft.set((o) => ({ ...o, via: undefined }))} onChange={(o) => draft.set((x) => ({ ...x, options: o }))} onClose={() => showOptions(false)} /> : null}
    </div>
  )
}
