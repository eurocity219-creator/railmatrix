/** „Where do you feel like going today?“ Erst drei kurze Fragen, dann Vorschläge, die der Fahrplan wirklich hergibt. */
import { useState, useSyncExternalStore } from 'react'
import type { Idea, Ideas, Photo, Station } from '../../shared/types.ts'
import { Icon } from '../components/icons.tsx'
import { Slider, Switch } from '../components/Slider.tsx'
import { StationPicker } from '../components/StationPicker.tsx'
import { BackButton, Empty, Problem, Segmented, Sheet } from '../components/ui.tsx'
import { WikiText } from '../components/AlongLine.tsx'
import { Picture } from '../components/TrainLook.tsx'
import { type Params, request, RequestError, useApi } from '../lib/api.ts'
import { changes, shortName, span } from '../lib/format.ts'
import { type Key, type T, useT } from '../lib/i18n.ts'
import { type Route } from '../lib/router.ts'
import { draft, settings, store } from '../lib/store.ts'
import { tap } from '../lib/touch.ts'
import { resultsLink } from './Search.tsx'

const MOODS: [string, Key][] = [['sea', 'tgSea'], ['lake', 'tgLake'], ['mountain', 'tgMountain'], ['oldtown', 'tgOldtown'], ['castle', 'tgCastle'], ['nature', 'tgNature'], ['food', 'tgFood'], ['wine', 'tgWine'], ['beer', 'tgBeer'], ['art', 'tgArt'], ['big', 'tgBig'], ['night', 'tgNight'], ['snow', 'tgSnow'], ['spa', 'tgSpa'], ['family', 'tgFamily'], ['quirky', 'tgQuirky']]
type Kind = 'day' | 'stay' | 'way'
interface Plan { kind: Kind; minutes: number; tags: string[]; wish: string; from?: Station; to?: Station }
const plan = store<Plan>('rm.ideas', { kind: 'day', minutes: 150, tags: [], wish: '' })
/** Bleibt stehen, wenn man einen Vorschlag öffnet und zurückkommt */
let kept: { r: Ideas; skip: string[] } | undefined

export function IdeasPage({ route }: { route: Route }) {
  const t = useT()
  const p = useSyncExternalStore(plan.subscribe, plan.get)
  const s = useSyncExternalStore(settings.subscribe, settings.get)
  const set = (x: Partial<Plan>) => { kept = undefined; plan.set((o) => ({ ...o, ...x })) }
  const [pick, setPick] = useState<'from' | 'to' | null>(null)
  const [state, setState] = useState<'busy' | RequestError | undefined>()
  const [got, setGot] = useState(() => (route.params.get('neu') ? undefined : kept))
  const from = p.from ?? draft.get().from
  const show = got && kept === got ? got : undefined

  const ask = async (skip: string[] = []) => {
    if (!from) return setPick('from')
    if (p.kind === 'way' && !p.to) return setPick('to')
    setState('busy')
    const at = (x: Station) => `${x.lat.toFixed(4)},${x.lon.toFixed(4)}`
    const q: Params = { at: at(from), name: from.name, minutes: p.kind === 'way' ? Math.max(p.minutes, 180) : p.minutes, tags: p.tags.join(','), wish: p.wish.trim(), pass: s.pass, stay: p.kind === 'stay', to: p.kind === 'way' ? at(p.to!) : undefined, toName: p.kind === 'way' ? p.to!.name : undefined, skip: skip.join(',') }
    try {
      const r = await request<Ideas>('ideas', q)
      kept = { r, skip: [...skip, ...r.ideas.map((i) => i.id)] }
      setGot(kept)
      setState(undefined)
      tap(true)
      requestAnimationFrame(() => document.getElementById('ideen')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }))
    } catch (e) { setState(e instanceof RequestError ? e : new RequestError('upstream')) }
  }
  const row = (which: 'from' | 'to', label: string, st: Station | undefined, hint: string) => (
    <button type="button" className="route-field" onClick={() => setPick(which)}><span className="route-label">{label}</span><span className={st ? 'route-value' : 'route-value is-empty'}>{st?.name ?? hint}</span></button>
  )
  return (
    <div className="page ideas-page">
      <section className="poster">
        <div className="display-tools"><BackButton /></div>
        <h1>{t('idTitle')}</h1>
        <p>{t('idText')}</p>
      </section>
      <form className="gutter ideas-form" onSubmit={(e) => { e.preventDefault(); void ask() }}>
        <div className="option"><h2>{t('idKind')}</h2><Segmented label={t('idKind')} value={p.kind} options={[['day', t('idDay')], ['stay', t('idStay')], ['way', t('idWay')]]} onChange={(kind) => set({ kind })} /></div>
        <div className="route-box">{row('from', t('idFrom'), from, t('fromHint'))}{p.kind === 'way' ? row('to', t('idWayTo'), p.to, t('idWayPick')) : null}</div>
        <Switch on={!!s.pass} label={t('idPass')} onChange={(pass) => { kept = undefined; settings.set((o) => ({ ...o, pass })) }} />
        <div className="option"><h2>{t('idFar')} <b>{span(p.minutes, t)}</b></h2><Slider value={p.minutes} min={30} max={p.kind === 'day' ? 300 : 600} step={15} label={t('idFar')} text={span(p.minutes, t)} marks={p.kind === 'day' ? [[60, '1 h'], [120, '2 h'], [180, '3 h'], [240, '4 h']] : [[120, '2 h'], [240, '4 h'], [360, '6 h'], [480, '8 h']]} onChange={(minutes) => set({ minutes })} /></div>
        <div className="option"><h2>{t('idMood')}</h2><div className="moods">{MOODS.map(([tag, k]) => <button key={tag} type="button" aria-pressed={p.tags.includes(tag)} onClick={() => set({ tags: p.tags.includes(tag) ? p.tags.filter((x) => x !== tag) : [...p.tags, tag].slice(-4) })}>{t(k)}</button>)}</div></div>
        <label className="pick"><span>{t('idWish')}</span><input type="text" maxLength={200} enterKeyHint="go" value={p.wish} placeholder={t('idWishHint')} onChange={(e) => set({ wish: e.target.value })} /></label>
        <button type="submit" className="button is-main" disabled={state === 'busy'}><Icon name="spark" size={20} />{t(state === 'busy' ? 'idBusy' : 'idGo')}</button>
      </form>
      <div className="gutter" id="ideen">
        {state instanceof RequestError ? (state.code === 'not_found' ? <Empty icon="spark" title={t('idNone')} /> : <Problem error={state} retry={() => ask()} />) : null}
        {show && !(state instanceof RequestError) ? <>
          {show.r.say ? <p className="ideas-say">{show.r.say}</p> : null}
          <ul className="ideas" aria-busy={state === 'busy'}>{show.r.ideas.map((x) => <Card key={x.id} x={x} ai={show.r.ai} from={from!} to={p.kind === 'way' ? p.to : undefined} />)}</ul>
          <button type="button" className="button" disabled={state === 'busy'} onClick={() => ask(show.skip)}><Icon name="reload" size={20} />{t(state === 'busy' ? 'idBusy' : 'idMore')}</button>
          <p className="block-sub">{show.r.ai ? t('idAi') : t('idNoAi')} {p.kind === 'day' ? t('idBack') : ''}</p>
        </> : null}
      </div>
      {pick ? <StationPicker key={pick} title={t(pick === 'from' ? 'idFrom' : 'idWayTo')} hint={t(pick === 'from' ? 'fromHint' : 'idWayPick')} onClose={() => setPick(null)} onPick={(st) => { set({ [pick]: st }); setPick(pick === 'from' && p.kind === 'way' && !p.to ? 'to' : null) }} /> : null}
    </div>
  )
}

/** Auf fünf Minuten gerundet, denn je nach Abfahrt sind es ein paar Minuten mehr oder weniger */
const about = (n: number, t: T) => `≈ ${span(Math.max(5, Math.round(n / 5) * 5), t)}`

function Card({ x, ai, from, to }: { x: Idea; ai: boolean; from: Station; to?: Station }) {
  const t = useT()
  const { lang } = settings.get()
  const [open, setOpen] = useState(false)
  const [bad, setBad] = useState(false)
  const q = useApi<Photo>(settings.get().demo ? null : 'photo', { title: x.wiki })
  const shot = q.data?.shots[0]
  // Unsere Sätze gibt es nur auf Deutsch und Englisch. Wer anders liest, bekommt den Artikel in seiner Sprache.
  const own = x.why && (ai || ['de', 'en'].includes(lang) || q.data?.lang !== lang) ? x.why : undefined
  const here: Station = { id: `stop:${x.lat.toFixed(5)},${x.lon.toFixed(5)}`, name: x.name, lat: x.lat, lon: x.lon, country: x.land, kind: 'stop' }
  // Beim Zwischenstopp führt die Suche über den Ort zum Ziel, sonst nur bis dorthin
  const link = to ? resultsLink(from, to, { via: here }) : resultsLink(from, here)
  return (
    <li className="idea">
      <button type="button" className="idea-photo" onClick={() => setOpen(true)} aria-label={`${x.name}: ${t('info')}`}>{shot && !bad ? <img src={shot.image} alt="" loading="lazy" decoding="async" onError={() => setBad(true)} /> : <Icon name="spark" size={40} />}<i><Icon name="info" size={20} /></i></button>
      <div className="idea-text">
        <h3>{x.name}<abbr className="country">{x.land}</abbr></h3>
        <p className="idea-ride"><b>{t('idRide', { t: about(x.minutes, t) })}</b><span>{x.trains <= 1 ? t('idDirect') : changes(x.trains - 1, t)}</span>{x.onward !== undefined && to ? <span>{t('idThen', { t: about(x.onward, t), s: shortName(to.name) })}</span> : null}{x.extra ? <span>{t('idExtra', { n: about(x.extra, t) })}</span> : null}</p>
        {own ? <p>{own}</p> : q.data?.text ? <p className="idea-wiki" lang={q.data.lang}>{q.data.text} <span>Wikipedia</span></p> : null}
        {x.tip ? <p className="idea-tip"><Icon name="info" size={18} />{x.tip}</p> : null}
        <a className="button is-main" href={link}>{t('idShow')}</a>
      </div>
      {open ? <Sheet title={x.name} onClose={() => setOpen(false)}><Picture shot={shot} alt={x.name} />{own ? <p>{own}</p> : null}<WikiText q={q.data} /></Sheet> : null}
    </li>
  )
}
