import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { type Landmark, passing } from '../../shared/landmarks.ts'
import { AccountPanel } from '../components/AccountPanel.tsx'
import { MARK_ICON } from '../components/AlongLine.tsx'
import { Icon } from '../components/icons.tsx'
import { addJourney, isRidden } from '../components/RideButton.tsx'
import { Empty, IconButton, TrainName } from '../components/ui.tsx'
import { clock, day, shortName, span } from '../lib/format.ts'
import { useT } from '../lib/i18n.ts'
import { href } from '../lib/router.ts'
import { drop, flag, landName, lateOf, minutesOf, type Ride, ridePath, rides, riding, settleRides, sums } from '../lib/ride.ts'
import { type SavedJourney, savedJourneys, settings } from '../lib/store.ts'

const lang = () => settings.get().lang
const number = (n: number, digits = 0) => new Intl.NumberFormat(lang() === 'en' ? 'en-GB' : 'de-AT', { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(n)
const kms = (n: number) => number(n, n < 100 ? 1 : 0)
export const yearOf = (r: Ride) => r.dep.slice(0, 4)

/** Vergangene gemerkte Reisen, die noch nicht im Tagebuch stehen */
function Ask({ list }: { list: SavedJourney[] }) {
  const t = useT()
  const [gone, setGone] = useState<string[]>([])
  const open = list.filter((s) => !gone.includes(s.id)).slice(0, 3)
  if (!open.length) return null
  return (
    <ul className="ride-ask">{open.map((s) => (
      <li key={s.id}><p><b>{t('rideAsk')}</b><span>{shortName(s.from)} – {shortName(s.to)}, {day(s.journey.dep.plan, t)}</span></p>
        <div className="row-gap"><button type="button" className="button is-main" onClick={() => void addJourney(s.journey)}>{t('rideYes')}</button><button type="button" className="button is-quiet" onClick={() => setGone((o) => [...o, s.id])}>{t('rideNo')}</button></div></li>
    ))}</ul>
  )
}

export function Diary() {
  const t = useT()
  const { demo } = useSyncExternalStore(settings.subscribe, settings.get)
  const raw = useSyncExternalStore(rides.subscribe, rides.get)
  const saved = useSyncExternalStore(savedJourneys.subscribe, savedJourneys.get)
  const all = useMemo(() => raw.filter((r) => !r.gone && !!r.demo === demo), [raw, demo])
  const years = [...new Set(all.map(yearOf))].sort().reverse()
  const [year, setYear] = useState('')
  const list = year && years.includes(year) ? all.filter((r) => yearOf(r) === year) : all
  const s = useMemo(() => sums(list), [list])
  const ask = saved.filter((x) => !!x.demo === demo && Date.parse(x.journey.arr.live ?? x.journey.arr.plan) < Date.now() && !isRidden(x.journey, raw))
  const seen = useMemo(() => {
    const all = new Map<string, { mark: Landmark; n: number }>()
    for (const r of list) for (const { mark } of passing(ridePath(r))) all.set(mark.id, { mark, n: (all.get(mark.id)?.n ?? 0) + 1 })
    return [...all.values()].sort((a, b) => b.n - a.n)
  }, [list])
  useEffect(() => void settleRides(), [])
  const months = new Map<string, Ride[]>()
  for (const r of list) months.set(r.dep.slice(0, 7), [...(months.get(r.dep.slice(0, 7)) ?? []), r])
  return (
    <>
      <Ask list={ask} />
      {all.length ? (
        <>
          <section className="diary-sum">
            {years.length > 1 ? <div className="year-row" role="group" aria-label={t('date')}>{['', ...years].map((y) => <button key={y} type="button" aria-pressed={y === year} onClick={() => setYear(y)}>{y || t('rideAll')}</button>)}</div> : null}
            <p className="diary-km"><b>{kms(s.km)}</b><span>km</span></p>
            <p className="diary-line">{span(s.minutes, t)} {t('rideTime')}, {s.count === 1 ? t('rideCount1') : t('rideCount', { n: s.count })}</p>
            {s.lands.length ? <ul className="flags" aria-label={t('rideLands')}>{s.lands.map(([c, km]) => <li key={c} title={`${landName(c, lang())}: ${kms(km)} km`}><span aria-hidden="true">{flag(c)}</span><b>{landName(c, lang())}</b><small>{kms(km)} km</small></li>)}</ul> : null}
          </section>
          <dl className="diary-facts">
            <div><dt>{t('rideStations')}</dt><dd>{s.stations}</dd></div>
            {s.known ? <div><dt>{t('rideLate')}</dt><dd className={s.late ? 'is-bad' : 'is-good'}>{span(s.late, t)}<small>{t('rideOnTime', { n: Math.round((s.onTime / s.known) * 100) })}</small></dd></div> : null}
            {s.longest ? <div><dt>{t('rideLongest')}</dt><dd>{kms(s.longest.km)} km<small>{shortName(s.longest.from.name)} – {shortName(s.longest.to.name)}</small></dd></div> : null}
            {s.fastest ? <div><dt>{t('rideFastest')}</dt><dd>{number(s.fastest.kmh)} km/h<small>{s.fastest.r.name}, {shortName(s.fastest.r.from.name)} – {shortName(s.fastest.r.to.name)}</small></dd></div> : null}
          </dl>
          <a className="ext-link" href={href('/karte', { tagebuch: year || 1 })}><span><b>{t('rideMap')}</b></span><Icon name="map" size={22} /></a>
          {seen.length ? <section className="seen">
            <h2 className="list-title">{t('rideMarks')}<small>{seen.length}</small></h2>
            <ul>{seen.map(({ mark, n }) => <li key={mark.id}><a href={href('/karte', { ort: mark.id })}><i className={`mark-icon is-${mark.kind}`}><Icon name={MARK_ICON[mark.kind]} size={18} /></i><span><b>{mark.name}</b>{n > 1 ? <small>{t('rideTimes', { n })}</small> : null}</span></a></li>)}</ul>
          </section> : null}
          {[...months].map(([m, part]) => (
            <section key={m}>
              <h2 className="list-title">{new Intl.DateTimeFormat(lang() === 'en' ? 'en-GB' : 'de-AT', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${m}-15T12:00:00Z`))}<small>{kms(part.reduce((n, r) => n + r.km, 0))} km</small></h2>
              <ul className="ride-list">{part.map((r) => <Row key={r.id} r={r} />)}</ul>
            </section>
          ))}
          <p className="quiet-link"><button type="button" className="link" onClick={() => download(list)}>{t('rideExport')}</button></p>
        </>
      ) : ask.length ? null : <Empty icon="train" title={t('rideEmpty')}><p>{t('rideEmptyHint')}</p></Empty>}
      <AccountPanel />
    </>
  )
}

function Row({ r }: { r: Ride }) {
  const t = useT()
  const l = lateOf(r)
  const m = minutesOf(r)
  return (
    <li>
      <details>
        <summary>
          <TrainName line={{ name: r.name, category: r.category, mode: r.mode }} />
          <span className="ride-ends"><b>{shortName(r.from.name)} – {shortName(r.to.name)}</b><small>{day(r.dep, t, false, r.from.tz)}, {span(m, t)}</small></span>
          <span className="ride-km">{kms(r.km)} km{riding(r) ? <small>{t('rideNow')}</small> : l === undefined ? null : <small className={l >= 1 ? 'is-bad' : 'is-good'}>{l >= 1 ? `+${l} min` : t('onTime')}</small>}</span>
        </summary>
        <div className="ride-more">
          <p>{clock(r.depLive ?? r.dep, r.from.tz)} {r.from.name}<br />{clock(r.arrLive ?? r.arr, r.to.tz)} {r.to.name}</p>
          <p>{Object.entries(r.lands).map(([c, km]) => `${flag(c)} ${landName(c, lang())}${km ? `: ${kms(km)} km` : ''}`).join(', ')}</p>
          <p>{[r.operator, m >= 5 && t('rideSpeed', { n: number(r.km / (m / 60)) }), t(r.exact ? 'rideExact' : 'rideRough')].filter(Boolean).join(', ')}</p>
          <div className="row-gap">{r.tripId ? <a className="button is-quiet" href={href('/zug', { id: r.tripId, ab: r.from.name, an: r.to.name })}>{t('openTrain')}</a> : null}<IconButton icon="trash" label={t('rideRemove')} onClick={() => drop(r.id)} /></div>
        </div>
      </details>
    </li>
  )
}

/** Tabelle für Excel und Co., mit Strichpunkt getrennt */
function download(list: Ride[]) {
  const q = (s: string | number | undefined) => `"${String(s ?? '').replace(/"/g, '""').replace(/^([=+@-])(?!\d)/, "'$1")}"`
  const head = ['Datum', 'Zug', 'Nummer', 'Betreiber', 'Von', 'Nach', 'Abfahrt Plan', 'Abfahrt', 'Ankunft Plan', 'Ankunft', 'Minuten', 'Verspätung', 'Kilometer', 'Länder']
  const rows = list.map((r) => [r.dep.slice(0, 10), r.name, r.number, r.operator, r.from.name, r.to.name, clock(r.dep, r.from.tz), r.depLive ? clock(r.depLive, r.from.tz) : '', clock(r.arr, r.to.tz), r.arrLive ? clock(r.arrLive, r.to.tz) : '', minutesOf(r), lateOf(r) ?? '', r.km.toFixed(1).replace('.', ','), Object.keys(r.lands).join(' ')])
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob(['\ufeff' + [head, ...rows].map((x) => x.map(q).join(';')).join('\r\n')], { type: 'text/csv' }))
  a.download = 'RailMatrix-Fahrten.csv'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}
