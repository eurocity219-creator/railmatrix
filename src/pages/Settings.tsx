/** Einstellungen: Sprache zuerst, dann Reisen, Aussehen, Hilfe */
import { useEffect, useState, useSyncExternalStore } from 'react'
import { Icon } from '../components/icons.tsx'
import { Switch } from '../components/Slider.tsx'
import { BackButton, IconButton, Segmented, Sheet } from '../components/ui.tsx'
import { TONGUES, tongue } from '../lang/list.ts'
import { clock, day } from '../lib/format.ts'
import { useT } from '../lib/i18n.ts'
import { tidy, unwatch, watching } from '../lib/push.ts'
import { settings } from '../lib/store.ts'
import { hush, tap } from '../lib/touch.ts'

const STATIC = import.meta.env.VITE_DEMO_ONLY === '1'

/** Alle Sprachen in ihrer eigenen Schreibweise, dazu das Wort für Zug */
export function LanguageSheet({ onClose }: { onClose(): void }) {
  const t = useT()
  const s = useSyncExternalStore(settings.subscribe, settings.get)
  return (
    <Sheet title={t('stLang')} onClose={onClose}>
      <ul className="tongues">
        {TONGUES.map((x) => (
          <li key={x.code}><button type="button" lang={x.code} aria-pressed={s.lang === x.code} onClick={() => { settings.set((o) => ({ ...o, lang: x.code })); tap(true); onClose() }}>
            <b>{x.name}</b><span>{x.train}</span>{s.lang === x.code ? <Icon name="check" size={20} /> : null}
          </button></li>
        ))}
      </ul>
      <p className="block-sub">{t('stLangNote')} {t('stLangMore')}</p>
      <p className="quiet-link"><a href="https://github.com/eurocity219-creator/railmatrix/issues" target="_blank" rel="noreferrer">{t('stLangFix')}</a></p>
    </Sheet>
  )
}
export function LanguageRow() {
  const t = useT()
  const s = useSyncExternalStore(settings.subscribe, settings.get)
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" className="set-row" onClick={() => setOpen(true)}><Icon name="globe" size={24} /><span><b>{tongue(s.lang)?.name ?? 'English'}</b><small>{t('stLang')}</small></span><Icon name="next" size={18} /></button>
      {open ? <LanguageSheet onClose={() => setOpen(false)} /> : null}
    </>
  )
}

export function SettingsPage() {
  const t = useT()
  const s = useSyncExternalStore(settings.subscribe, settings.get)
  const bells = useSyncExternalStore(watching.subscribe, watching.get)
  useEffect(tidy, [])
  const standalone = typeof matchMedia !== 'undefined' && matchMedia('(display-mode: standalone)').matches
  return (
    <div className="page data-page">
      <header className="bar is-blue"><BackButton /><h1 className="bar-title"><b>{t('settings')}</b></h1></header>
      <div className="gutter">
        <section className="block"><h2>{t('language')}</h2><LanguageRow /></section>
        <section className="block">
          <h2>{t('stTravel')}</h2>
          <Switch on={!!s.pass} label={t('passOn')} hint={t('passText')} onChange={(pass) => settings.set((o) => ({ ...o, pass }))} />
          <p className="quiet-link"><a href="https://www.interrail.com/en-int/plan-your-trip/tips-and-tricks/trains-europe/railway-companies" target="_blank" rel="noreferrer">{t('passList')}</a></p>
          <h3>{t('ntAll')}</h3>
          {bells.length ? <ul className="saved-list">{bells.map((w) => <li key={w.id} className="saved-trip"><a href={w.url}><span className="route-ends"><b>{w.name}</b></span><small>{w.ab} – {w.an}, {day(w.until, t)} {clock(w.until)}</small></a><IconButton icon="trash" label={t('ntOff')} onClick={() => void unwatch(w.id)} /></li>)}</ul> : <p className="block-sub">{t('ntNone')}</p>}
        </section>
        <section className="block">
          <div className="option"><h2>{t('theme')}</h2><Segmented label={t('theme')} value={s.theme} options={[['auto', t('themeAuto')], ['light', t('themeLight')], ['dark', t('themeDark')]]} onChange={(theme) => settings.set((o) => ({ ...o, theme }))} /></div>
          <Switch on={!s.still} label={t('buzzOn')} hint={t('buzzText')} onChange={(on) => { hush(!on); settings.set((o) => ({ ...o, still: !on || undefined })) }} />
          {STATIC ? null : <Switch on={s.demo} label={t('demoOn')} hint={t('demoText')} onChange={(demo) => settings.set((o) => ({ ...o, demo }))} />}
        </section>
        <section className="block">
          <a className="set-row" href="#/hilfe"><Icon name="help" size={24} /><span><b>{t('stHelp')}</b><small>{t('stHelpText')}</small></span><Icon name="next" size={18} /></a>
          <a className="set-row" href="#/daten"><Icon name="layers" size={24} /><span><b>{t('stData')}</b><small>{t('stDataText')}</small></span><Icon name="next" size={18} /></a>
        </section>
        {standalone ? null : <section className="block"><h2>{t('install')}</h2><p>{t('installText')}</p></section>}
        <section className="block"><h2>{t('privacy')}</h2><ul className="plain"><li>{t('privacy1')}</li><li>{t('privacy2')}</li><li>{t('privacy3')}</li><li>{t('privacy4')}</li></ul></section>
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
