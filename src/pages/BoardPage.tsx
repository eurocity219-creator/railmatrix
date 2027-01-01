import { useMemo, useState, useSyncExternalStore } from 'react'
import type { Board, BoardRow, Station } from '../../shared/types.ts'
import { Icon } from '../components/icons.tsx'
import { StationPicker, StationRow } from '../components/StationPicker.tsx'
import { BackButton, Empty, IconButton, Problem, Segmented, Skeleton, Stale, Track, TrainName } from '../components/ui.tsx'
import { type Params, request, RequestError, useApi } from '../lib/api.ts'
import { best, clock, day, fromLocalInput, late, shortName, span, toLocalInput } from '../lib/format.ts'
import { german, type T, useT } from '../lib/i18n.ts'
import { go, href, type Route } from '../lib/router.ts'
import { recentStations, rememberStation, sameStation, savedStations } from '../lib/store.ts'
import { SOURCE_NAME } from '../lib/sources.ts'
import { Notices } from './Train.tsx'

export const boardLink = (s: Pick<Station, 'id' | 'name' | 'lat' | 'lon'>, more: Params = {}) =>
  href('/bahnhof', { id: s.id, name: s.name, ort: s.lat || s.lon ? `${s.lat.toFixed(4)},${s.lon.toFixed(4)}` : undefined, ...more } as Record<string, string>)

export function BoardPage({ route, active }: { route: Route; active?: string }) {
  return route.params.get('id') ? <BoardView route={route} active={active} /> : <PickStation />
}

function PickStation() {
  const t = useT()
  const [open, setOpen] = useState(false)
  const favourites = useSyncExternalStore(savedStations.subscribe, savedStations.get)
  const recent = useSyncExternalStore(recentStations.subscribe, recentStations.get).filter((s) => s.kind === 'stop' && !favourites.some((f) => f.id === s.id))
  const pick = (s: Station) => {
    rememberStation(s)
    setOpen(false)
    go(boardLink(s))
  }
  return (
    <div className="page board-page is-pick">
      <section className="poster is-short">
        <h1>{t('station')}</h1>
        <button type="button" className="route-field is-alone" onClick={() => setOpen(true)}><Icon name="search" /><span className="route-value is-empty">{t('boardHint')}</span></button>
      </section>
      <div className="gutter">
        {favourites.length ? <><h2 className="list-title">{t('saved')}</h2><ul className="station-list">{favourites.map((s) => <StationRow key={s.id} s={s} onPick={pick} />)}</ul></> : null}
        <h2 className="list-title">{t(recent.length ? 'recent' : 'tryOut')}</h2>
        <ul className="station-list">
          {(recent.length ? recent : BIG).map((s) => <StationRow key={s.id} s={s} onPick={pick} />)}
        </ul>
      </div>
      {open ? <StationPicker title={t('station')} hint={t('boardHint')} stopsOnly onPick={pick} onClose={() => setOpen(false)} /> : null}
    </div>
  )
}
const B = (name: string, lat: number, lon: number, country: string): Station => ({ id: `stop:${lat.toFixed(4)},${lon.toFixed(4)}`, name, lat, lon, country, kind: 'stop' })
const BIG = [B('Wien Hbf', 48.1851, 16.3778, 'AT'), B('Zürich HB', 47.3782, 8.5402, 'CH'), B('Berlin Hbf', 52.5251, 13.3694, 'DE'), B('Bruxelles-Midi', 50.8357, 4.3363, 'BE'), B('Helsinki', 60.1719, 24.9414, 'FI')]

const rowKey = (r: BoardRow) => (r.tripId || r.line.name) + r.at.plan
const FAST = ['highspeed', 'longdistance', 'night']
type Filter = 'rail' | 'fast' | 'regio' | 'all'
const MODES: Record<Filter, string> = { rail: '', fast: 'fast,long', regio: 'regional,suburban', all: 'fast,long,regional,suburban,local,coach,ferry' }

interface Older { key: string; before: BoardRow[]; after: BoardRow[]; earlier?: string; later?: string }
/** Nachgeladene Zeilen überleben den Ausflug zu einem Zug */
const kept: { value?: Older } = {}

/** Datum und Uhrzeit erst übernehmen, wenn die Eingabe fertig ist. Sonst schließt sich am iPhone das Zeitrad. */
function When({ input, onDone, t }: { input: { date: string; time: string }; onDone(v: { date: string; time: string }): void; t: T }) {
  const [v, set] = useState(input)
  const done = () => { if (v.date && v.time && (v.date !== input.date || v.time !== input.time)) onDone(v) }
  return (
    <form className="when-fields" onSubmit={(e) => { e.preventDefault(); done() }} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) done() }}>
      <input type="date" aria-label={t('date')} value={v.date} onChange={(e) => set({ ...v, date: e.target.value })} />
      <input type="time" aria-label={t('time')} value={v.time} onChange={(e) => set({ ...v, time: e.target.value })} />
      <button type="submit" className="button is-main" aria-label={t('apply')} title={t('apply')} disabled={v.date === input.date && v.time === input.time}><Icon name="check" /></button>
    </form>
  )
}

function BoardView({ route, active }: { route: Route; active?: string }) {
  const t = useT()
  const p = route.params
  const id = p.get('id')!
  const name = p.get('name') ?? ''
  const arrivals = p.get('an') === '1'
  const filter = (p.get('art') as Filter) || 'rail'
  const time = p.get('zeit') && !Number.isNaN(Date.parse(p.get('zeit')!)) ? p.get('zeit') : null
  const base: Params = { station: id, name, at: p.get('ort'), arrivals, time, modes: MODES[filter] }
  const q = useApi<Board>('board', base, 30_000)
  const [older, setOlder_] = useState<Older>(() => (kept.value?.key === route.full ? kept.value : { key: route.full, before: [], after: [] }))
  const setOlder = (next: (o: Older) => Older) => setOlder_((o) => (kept.value = next(o)))
  const [busy, setBusy] = useState<'before' | 'after' | 'fail' | undefined>()
  const [timing, setTiming] = useState(!!time)
  const fav = useSyncExternalStore(savedStations.subscribe, savedStations.get)
  const [la, lo] = p.get('ort')?.split(',').map(Number) ?? [0, 0]
  const self = { id, name, lat: la, lon: lo }
  const isFav = fav.some((s) => sameStation(s, self))
  const extra = older.key === route.full ? older : { key: route.full, before: [], after: [], earlier: undefined, later: undefined }
  const link = (more: Params) => boardLink({ id, name, lat: 0, lon: 0 }, { ort: p.get('ort'), an: arrivals, art: filter === 'rail' ? undefined : filter, zeit: time, ...more })
  const rows = useMemo(() => {
    const seen = new Set<string>()
    return [...extra.before, ...(q.data?.rows ?? []), ...extra.after].filter((r) => !seen.has(rowKey(r)) && seen.add(rowKey(r)))
  }, [q.data, extra.before, extra.after])

  const page = async (dir: 'before' | 'after') => {
    const cursor = dir === 'before' ? extra.earlier ?? q.data?.earlier : extra.later ?? q.data?.later
    if (!cursor || busy === 'before' || busy === 'after') return
    setBusy(dir)
    try {
      const r = await request<Board>('board', { ...base, cursor })
      setOlder((o) => {
        const e = o.key === route.full ? o : { key: route.full, before: [], after: [] }
        return dir === 'before' ? { ...e, before: [...r.rows, ...e.before], earlier: r.earlier } : { ...e, after: [...e.after, ...r.rows], later: r.later }
      })
      setBusy(undefined)
    } catch (e) {
      setBusy(e instanceof RequestError ? 'fail' : undefined)
    }
  }
  const station = q.data?.station
  const toggle = () => savedStations.set((old) => (isFav ? old.filter((s) => !sameStation(s, self)) : [...old, { id, name, lat: station?.lat ?? 0, lon: station?.lon ?? 0, country: station?.country, kind: 'stop' }]))
  // Uhrzeiten gelten am Bahnhof, nicht am Ort des Geräts
  const tz = q.data?.rows[0]?.tz
  const input = toLocalInput(time ? Date.parse(time) : Date.now(), tz)
  let lastDay = ''
  return (
    <div className={`page board-page ${arrivals ? 'is-arrivals' : 'is-departures'}`}>
      <header className="board-head">
        <div className="bar-line">
          <BackButton fallback="#/bahnhof" />
          <h1><a href="#/bahnhof">{shortName(name)}</a></h1>
          <IconButton icon="clock" label={t('time')} pressed={timing} onClick={() => { if (timing && time) go(link({ zeit: undefined }), true); setTiming(!timing) }} />
          <IconButton icon="save" fill={isFav} pressed={isFav} label={t(isFav ? 'unsave' : 'save')} onClick={toggle} />
        </div>
        <Segmented label={t('station')} value={arrivals ? 'an' : 'ab'} options={[['ab', t('departures')], ['an', t('arrivals')]]} onChange={(v) => go(link({ an: v === 'an' }), true)} />
        {timing ? (
          <When key={`${input.date}${time ?? ''}`} input={input} t={t} onDone={(v) => go(link({ zeit: new Date(fromLocalInput(v.date, v.time, tz)).toISOString() }), true)} />
        ) : null}
      </header>
      <div className="chips" role="group" aria-label={t('modes')}>
        {([['rail', 'filter'], ['fast', 'filterFast'], ['regio', 'filterRegio'], ['all', 'filterAll']] as const).map(([v, k]) => (
          <button key={v} type="button" aria-pressed={filter === v} onClick={() => go(link({ art: v === 'rail' ? undefined : v }), true)}>{t(k)}</button>
        ))}
      </div>
      <Stale q={q} />
      {!q.data && q.error ? <Problem error={q.error} retry={q.reload} /> : null}
      {!q.data && q.loading ? <Skeleton rows={9} kind="board" /> : null}
      {q.data && !rows.length ? <Empty icon="board" title={t('boardEmpty')} /> : null}
      {rows.length ? (
        <>
          <button type="button" className="more" disabled={busy === 'before'} onClick={() => page('before')}><Icon name="up" size={18} />{t(busy === 'before' ? 'loading' : 'earlier')}</button>
          <p className="board-cols" aria-hidden="true"><span>{t('colTime')}</span><span>{t(arrivals ? 'colFrom' : 'colTo')}</span><span>{t('track')}</span></p>
          <ol className="board">
            {rows.map((r) => {
              const d = day(best(r.at), t, true, r.tz)
              const head = d !== lastDay && (lastDay !== '' || d !== t('day0')) ? d : undefined
              lastDay = d
              return <Row key={rowKey(r)} r={r} head={head} active={active === r.tripId} here={name} arrivals={arrivals} />
            })}
          </ol>
          <button type="button" className="more" disabled={busy === 'after'} onClick={() => page('after')}><Icon name="down" size={18} />{t(busy === 'after' ? 'loading' : 'later')}</button>
          {busy === 'fail' ? <p className="stale" role="alert">{t('errUpstream')}</p> : null}
        </>
      ) : null}
      {q.data ? (
        <div className="gutter">
          <Notices list={q.data.notices} t={t} />
          <p className="board-src">{t('updated', { t: clock(q.data.updatedAt) })}. {t('sources')}: {q.data.sources.map((s) => SOURCE_NAME[s.id] + (s.state === 'error' ? ` (${t('srcError')})` : '')).join(', ')}{q.data.checks ? `. ${t('boardChecks', { a: q.data.checks.agree, n: q.data.checks.agree + q.data.checks.differ })}` : ''}</p>
        </div>
      ) : null}
    </div>
  )
}

function Row({ r, head, active, here, arrivals }: { r: BoardRow; head?: string; active: boolean; here: string; arrivals: boolean }) {
  const t = useT()
  const l = late(r.at)
  const en = !german()
  const reason = r.reasons?.find((x) => x.kind === 'delay')
  const show = reason && (r.cancelled || (l ?? 0) >= 3)
  const inner = (
    <>
      <span className="board-time">
        <b>{clock(r.at.plan, r.tz)}</b>
        {r.cancelled ? null : l === undefined ? <span className="is-plan">{t('byPlan')}</span> : l >= 1 ? <span className="is-late">{clock(best(r.at), r.tz)}</span> : <span className="is-ok">{l <= -1 ? clock(best(r.at), r.tz) : t('onTime')}</span>}
      </span>
      <span className="board-main">
        <span className="board-dest">{r.direction}</span>
        <span className="board-sub"><TrainName line={r.line} size="small" />{r.via?.length ? <span className="board-via">{r.via.map(shortName).join(', ')}</span> : null}</span>
        {r.detour ? <span className="board-flag is-detour"><Icon name="warn" size={16} />{t('dtShort', { n: span(r.detour.longer, t) })}: {shortName(r.detour.to)}</span> : null}
        {r.portions && r.portions.length > 1 ? <span className="board-flag is-split"><Icon name="split" size={16} />{r.portions.map((x) => shortName(x.to)).join(' / ')} ({t('ptShort')})</span> : null}
        {r.line.title ? <span className="board-name">{r.line.title}</span> : null}
        {show ? <span className="board-reason">{en ? reason.textEn ?? reason.text : reason.text}</span> : null}
      </span>
      {r.cancelled ? <span className="board-gone">{t('cancelled')}</span> : <Track now={r.track} plan={r.planTrack} sector={r.sector} />}
    </>
  )
  return (
    <>
      {head ? <li className="board-day"><h2>{head}</h2></li> : null}
      <li className={`board-row${r.cancelled ? ' is-cancelled' : ''}${FAST.includes(r.line.mode) ? ' is-fast' : ''}`}>
        {r.tripId ? <a href={href('/zug', { id: r.tripId, [arrivals ? 'an' : 'ab']: here })} aria-current={active ? 'true' : undefined}>{inner}</a> : <div>{inner}</div>}
      </li>
    </>
  )
}
