import { useState, useSyncExternalStore } from 'react'
import type { Journey, TripLeg } from '../../shared/types.ts'
import { Icon } from '../components/icons.tsx'
import { trouble } from '../components/Connection.tsx'
import { Delay, Empty, IconButton, Segmented, Time, useNow } from '../components/ui.tsx'
import { useApi } from '../lib/api.ts'
import { best, clock, day, late, shortName } from '../lib/format.ts'
import { upNext } from '../lib/follow.ts'
import { useT } from '../lib/i18n.ts'
import { href } from '../lib/router.ts'
import { type SavedJourney, savedJourneys, savedStations, savedTrains, settings } from '../lib/store.ts'
import { rides } from '../lib/ride.ts'
import { boardLink } from './BoardPage.tsx'
import { Diary } from './Diary.tsx'

/** Bleibt stehen, solange die App offen ist */
let lastTab: 'plan' | 'done' | undefined
const over = (s: SavedJourney, now: number) => Date.parse(best(s.journey.arr)) < now - 3_600_000

function Trip({ s, onRemove }: { s: SavedJourney; onRemove?(): void }) {
  const t = useT()
  const now = useNow(60_000)
  const start = Date.parse(s.journey.dep.plan)
  const soon = !over(s, now) && start - now < 6 * 3_600_000 && !!s.demo === settings.get().demo
  const q = useApi<Journey>(soon ? 'journey' : null, { id: s.id }, 60_000)
  const j = q.data ?? s.journey
  const issue = trouble(j, t)
  const l = late(j.arr)
  const rides = j.legs.filter((x): x is TripLeg => x.type === 'trip')
  const from = rides[0]?.calls[0].tz
  const to = rides.at(-1)?.calls.at(-1)?.tz
  const next = rides.find((x) => Date.parse(best(x.calls[0].dep!)) > now)
  return (
    <li className="saved-trip">
      <a href={href('/reise', { id: s.id })}>
        <span className="saved-when">{day(j.dep.plan, t, false, from)}</span>
        <span className="route-ends"><b>{shortName(s.from)}</b><b>{shortName(s.to)}</b></span>
        <span className="saved-times"><Time m={j.dep} tz={from} /><span className="dash" aria-hidden="true" /><Time m={j.arr} tz={to} />{issue ? <span className={`issue is-${issue.level}`}><Icon name="warn" size={15} />{issue.text}</span> : l !== undefined ? <Delay minutes={l} /> : null}</span>
        {q.error && soon ? <small>{t('stale', { t: clock(q.at ?? (Date.parse(s.journey.updatedAt ?? s.at))) })}</small> : null}
        {next && start < now ? <small>{next.line.name}, {t('leavesAt', { t: clock(best(next.calls[0].dep!), next.calls[0].tz) })}, {shortName(next.calls[0].name)}</small> : null}
      </a>
      {onRemove ? <IconButton icon="trash" label={t('remove')} onClick={onRemove} /> : null}
    </li>
  )
}

/** Auf der Startseite: die nächste gemerkte Reise mit aktuellem Stand */
export function UpcomingTrips() {
  const t = useT()
  const all = useSyncExternalStore(savedJourneys.subscribe, savedJourneys.get)
  const now = useNow(60_000)
  const { demo } = useSyncExternalStore(settings.subscribe, settings.get)
  // Die allernächste steht schon als Bordkarte darüber
  const first = upNext(all, savedTrains.get(), now, demo)
  const next = all.filter((s) => !over(s, now) && !!s.demo === demo && !(first?.kind === 'reise' && first.s.id === s.id)).sort((a, b) => a.journey.dep.plan.localeCompare(b.journey.dep.plan)).slice(0, 2)
  return next.length ? <section><h2 className="list-title">{t('saved')}</h2><ul className="saved-list">{next.map((s) => <Trip key={s.id} s={s} />)}</ul></section> : null
}

export function SavedPage() {
  const t = useT()
  const { demo } = useSyncExternalStore(settings.subscribe, settings.get)
  // Erfundene und echte Fahrten stehen nie nebeneinander
  const journeys = useSyncExternalStore(savedJourneys.subscribe, savedJourneys.get).filter((s) => !!s.demo === demo)
  const trains = useSyncExternalStore(savedTrains.subscribe, savedTrains.get).filter((s) => !!s.demo === demo)
  const stations = useSyncExternalStore(savedStations.subscribe, savedStations.get)
  const now = useNow(60_000)
  const sorted = [...journeys].sort((a, b) => a.journey.dep.plan.localeCompare(b.journey.dep.plan))
  const drop = (id: string) => savedJourneys.set((o) => o.filter((x) => x.id !== id))
  const past = sorted.filter((s) => over(s, now)).reverse()
  const [tab, setTab] = useState<'plan' | 'done'>(() => lastTab ?? (rides.get().some((r) => !r.gone) && !journeys.some((s) => !over(s, Date.now())) ? 'done' : 'plan'))
  return (
    <div className="page saved-page">
      <section className="poster is-short"><h1>{t('mine')}</h1></section>
      <div className="gutter">
        <div className="trip-tabs"><Segmented value={tab} label={t('mine')} options={[['plan', t('planned')], ['done', t('ridden')]]} onChange={(v) => { lastTab = v; setTab(v) }} /></div>
        {tab === 'done' ? <Diary /> : <>
        {!journeys.length && !trains.length && !stations.length ? <Empty icon="save" title={t('savedEmpty')}><p>{t('savedEmptyHint')}</p></Empty> : null}
        {sorted.length > past.length ? <section><h2 className="list-title">{t('journeys')}</h2><ul className="saved-list">{sorted.filter((s) => !over(s, now)).map((s) => <Trip key={s.id} s={s} onRemove={() => drop(s.id)} />)}</ul></section> : null}
        {trains.length ? (
          <section><h2 className="list-title">{t('trains')}</h2><ul className="saved-list">
            {trains.map((x) => <li key={x.id} className="saved-trip"><a href={href(x.ab ? '/live' : '/zug', x.ab ? { zug: x.id, ab: x.ab, an: x.an } : { id: x.id })}><span className="saved-when">{x.name}</span><span className="route-ends"><b>{shortName(x.from)}</b><b>{shortName(x.to)}</b></span>{x.dep ? <small>{day(x.dep, t, false, x.tz)}, {t('plannedAt', { t: clock(x.dep, x.tz) })}</small> : null}</a><IconButton icon="trash" label={t('remove')} onClick={() => savedTrains.set((o) => o.filter((y) => y.id !== x.id))} /></li>)}
          </ul></section>
        ) : null}
        {stations.length ? (
          <section><h2 className="list-title">{t('stations')}</h2><ul className="saved-list">
            {stations.map((s) => <li key={s.id} className="saved-trip"><a href={boardLink(s)}><span className="route-ends"><b>{s.name}</b></span></a><IconButton icon="trash" label={t('remove')} onClick={() => savedStations.set((o) => o.filter((y) => y.id !== s.id))} /></li>)}
          </ul></section>
        ) : null}
        {past.length ? <section className="is-past"><h2 className="list-title">{t('past')}</h2><ul className="saved-list">{past.map((s) => <Trip key={s.id} s={s} onRemove={() => drop(s.id)} />)}</ul></section> : null}
        </>}
      </div>
    </div>
  )
}
