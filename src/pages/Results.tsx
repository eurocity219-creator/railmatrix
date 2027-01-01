import { useEffect, useMemo, useState } from 'react'
import type { Journey, JourneyList, Station } from '../../shared/types.ts'
import { Icon } from '../components/icons.tsx'
import { awards, ConnectionCard } from '../components/Connection.tsx'
import { DateStrip } from '../components/DateStrip.tsx'
import { countOptions, OptionsSheet } from '../components/Options.tsx'
import { BackButton, Empty, IconButton, Problem, Skeleton, Stale } from '../components/ui.tsx'
import { type Params, request, RequestError, useApi } from '../lib/api.ts'
import { best, clock, day, shortName } from '../lib/format.ts'
import { useT } from '../lib/i18n.ts'
import { keepJourney } from '../lib/known.ts'
import { go, href, type Route } from '../lib/router.ts'
import { draft, type Options, revisit } from '../lib/store.ts'
import { resultsLink } from './Search.tsx'

interface Extra { before: Journey[]; after: Journey[]; earlier?: string; later?: string }
const extras = new Map<string, Extra>()

export function readOptions(p: URLSearchParams): Options {
  return {
    modes: p.get('mittel')?.split(',').filter(Boolean) ?? [], max: p.has('max') ? Number(p.get('max')) : undefined, buffer: Number(p.get('puffer') ?? 0),
    wheelchair: p.get('rolli') === '1', bike: p.get('rad') === '1', nores: p.get('frei') === '1',
  }
}

export function ResultsPage({ route, active }: { route: Route; active?: string }) {
  const t = useT()
  const p = route.params
  const key = route.full
  const rescue = p.get('rettung') === '1'
  const time = p.get('zeit') && !Number.isNaN(Date.parse(p.get('zeit')!)) ? p.get('zeit')! : undefined
  const query: Params = {
    from: p.get('von'), fromName: p.get('vonName'), to: p.get('nach'), toName: p.get('nachName'), via: p.get('ueber'), viaName: p.get('ueberName'), time, arrive: p.get('an'), modes: p.get('mittel'), max: p.get('max'),
    buffer: p.get('puffer'), wheelchair: p.get('rolli'), bike: p.get('rad'), nores: p.get('frei'),
    rescue: p.get('rettung'), fromAt: rescue ? p.get('vonOrt') : undefined, toAt: rescue ? p.get('nachOrt') : undefined,
  }
  const q = useApi<JourneyList>('journeys', query, 90_000)
  const [extra, setExtra] = useState<Extra>(() => extras.get(key) ?? { before: [], after: [] })
  const [more, setMore] = useState<{ dir?: 'before' | 'after'; error?: RequestError }>({})
  const [sheet, setSheet] = useState(false)
  useEffect(() => {
    setExtra(extras.get(key) ?? { before: [], after: [] })
    setMore({})
  }, [key])

  const list = useMemo(() => {
    const seen = new Set<string>()
    const sig = (j: Journey) => j.legs.map((l) => (l.type === 'trip' ? l.tripId : 'w')).join() + j.dep.plan
    return [...extra.before, ...(q.data?.journeys ?? []), ...extra.after]
      .filter((j) => !seen.has(sig(j)) && seen.add(sig(j)))
      .sort((a, b) => (rescue ? best(a.arr).localeCompare(best(b.arr)) : a.dep.plan.localeCompare(b.dep.plan)))
  }, [q.data, extra, rescue])
  const zone = list[0]?.legs.find((l) => l.type === 'trip')
  const tz = zone?.type === 'trip' ? zone.calls[0].tz : undefined
  // Nach Tagen getrennt. In der Rettungssuche zählt nur, wer zuerst ankommt.
  const parts = useMemo(() => {
    const out: { day: string; list: Journey[] }[] = []
    for (const j of list) {
      const d = day(j.dep.plan, t, true, tz)
      if (out.at(-1)?.day === d) out.at(-1)!.list.push(j)
      else out.push({ day: d, list: [j] })
    }
    return out
  }, [list, t, tz])
  const won = useMemo(() => awards(list, t), [list, t])

  const page = async (dir: 'before' | 'after') => {
    const cursor = dir === 'before' ? extra.earlier ?? q.data?.earlier : extra.later ?? q.data?.later
    if (!cursor || more.dir) return
    setMore({ dir })
    try {
      const r = await request<JourneyList>('journeys', { ...query, cursor })
      const next: Extra = dir === 'before' ? { ...extra, before: [...r.journeys, ...extra.before], earlier: r.earlier } : { ...extra, after: [...extra.after, ...r.journeys], later: r.later }
      extras.set(key, next)
      setExtra(next)
      setMore({})
    } catch (e) {
      setMore({ error: e instanceof RequestError ? e : new RequestError('upstream') })
    }
  }
  const from = p.get('vonName') ?? ''
  const to = p.get('nachName') ?? ''
  const options = readOptions(p)
  const count = countOptions(options)
  const st = (id: string | null, name: string): Station => {
    const [lat, lon] = (id === p.get('von') ? p.get('vonOrt') : id === p.get('nach') ? p.get('nachOrt') : null)?.split(',').map(Number) ?? [0, 0]
    return { id: id ?? '', name, lat, lon, kind: 'stop' }
  }
  const apply = (o: Options) => {
    draft.set((d) => ({ ...d, options: o }))
    go(resultsLink(st(p.get('von'), from), st(p.get('nach'), to), { via: p.get('ueber') ? st(p.get('ueber'), p.get('ueberName') ?? '') : undefined, time, arrive: p.get('an') === '1', options: o, rescue }), true)
  }
  const edit = () => {
    const place = (id: string | null, name: string | null) => (id && name ? st(id, name) : undefined)
    draft.set((d) => ({ ...d, from: place(p.get('von'), from) ?? d.from, to: place(p.get('nach'), to) ?? d.to, via: place(p.get('ueber'), p.get('ueberName')), options }))
    revisit.time = time
    revisit.arrive = p.get('an') === '1'
  }
  return (
    <div className="page results-page">
      <header className="bar is-blue">
        <BackButton />
        <a className="bar-title" href="#/" onClick={edit} aria-label={`${from}, ${to}. ${t('edit')}`}>
          <b>{shortName(from)}</b><b>{shortName(to)}</b>
          <small>{time ? `${day(time, t, false, tz)}, ${t(p.get('an') === '1' ? 'arrive' : 'depart')} ${clock(time, tz)}` : `${t('depart')} ${t('now').toLowerCase()}`}{p.get('ueberName') ? `, ${t('viaList', { s: shortName(p.get('ueberName')!) })}` : ''}</small>
        </a>
        <span className="has-count"><IconButton icon="options" label={count ? `${t('options')}, ${t('optionsOn', { n: count })}` : t('options')} onClick={() => setSheet(true)} />{count ? <i>{count}</i> : null}</span>
      </header>
      {rescue ? null : <DateStrip time={time} tz={tz} onPick={(next) => go(resultsLink(st(p.get('von'), from), st(p.get('nach'), to), { via: p.get('ueber') ? st(p.get('ueber'), p.get('ueberName') ?? '') : undefined, time: next, arrive: !!next && p.get('an') === '1', options }), true)} />}
      <Stale q={q} />
      {rescue ? <p className="rescue-note">{t('rescueNote')}</p> : null}
      {!q.data && q.error ? <Problem error={q.error} retry={q.reload} /> : null}
      {!q.data && q.loading ? <Skeleton rows={6} kind="cards" /> : null}
      {q.data && !list.length ? <Empty icon="search" title={t('noJourneys')}><p>{t('noJourneysHint')}</p>{count ? <button type="button" className="button" onClick={() => setSheet(true)}>{t('options')}</button> : null}</Empty> : null}
      {parts.length ? (
        <>
          <button type="button" className="more" disabled={!!more.dir} onClick={() => page('before')}><Icon name="up" size={18} />{t(more.dir === 'before' ? 'loading' : 'earlier')}</button>
          {parts.map((w, i) => (
            <section key={w.list[0].id} className="cx-group" aria-label={`${t('results')}, ${w.day}`}>
              {i || w.day !== t('day0') ? <h2 className="cx-day">{w.day}</h2> : null}
              <ol className="cx-list">
                {w.list.map((j) => <ConnectionCard key={j.id} j={j} won={won.get(j)} active={active === j.id} names={{ from, to }} to={href('/reise', { id: j.id, ...(j.legs[0].type === 'walk' ? { von: from } : {}), ...(j.legs.at(-1)!.type === 'walk' ? { nach: to } : {}) })} onOpen={() => keepJourney(j)} />)}
              </ol>
            </section>
          ))}
          <button type="button" className="more" disabled={!!more.dir} onClick={() => page('after')}><Icon name="down" size={18} />{t(more.dir === 'after' ? 'loading' : 'later')}</button>
          {more.error ? <p className="stale" role="alert">{t(more.error.code === 'offline' ? 'errOffline' : 'errUpstream')}</p> : null}
        </>
      ) : null}
      {q.data && !rescue ? (
        <a className="rescue more-ways" href={resultsLink(st(p.get('von'), from), st(p.get('nach'), to), { via: p.get('ueber') ? st(p.get('ueber'), p.get('ueberName') ?? '') : undefined, time, arrive: p.get('an') === '1', options: { ...options, modes: [], max: undefined }, rescue: true })}>
          <Icon name="bus" size={26} /><span><b>{t('moreWays')}</b><small>{t('moreWaysText')}</small></span><Icon name="next" size={18} />
        </a>
      ) : null}
      {sheet ? <FilterSheet value={options} onApply={apply} onClose={() => setSheet(false)} /> : null}
    </div>
  )
}
function FilterSheet({ value, onApply, onClose }: { value: Options; onApply(o: Options): void; onClose(): void }) {
  const [o, set] = useState(value)
  return <OptionsSheet value={o} onChange={set} onClose={() => { if (JSON.stringify(o) !== JSON.stringify(value)) onApply(o); onClose() }} />
}
