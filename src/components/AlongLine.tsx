import { useEffect, useMemo, useRef, useState } from 'react'
import { type Landmark, passing } from '../../shared/landmarks.ts'
import type { Photo, TripLeg } from '../../shared/types.ts'
import { useApi } from '../lib/api.ts'
import { german, useT } from '../lib/i18n.ts'
import { href } from '../lib/router.ts'
import { settings } from '../lib/store.ts'
import { pathOf } from '../lib/track.ts'
import { Icon } from './icons.tsx'
import { Picture } from './TrainLook.tsx'
import { Sheet } from './ui.tsx'

export const MARK_ICON = { tunnel: 'tunnel', bridge: 'bridge', line: 'train', pass: 'mount', view: 'eye' } as const
export const markFacts = (m: Landmark, building: string) => [m.building ? building : undefined, m.km && `${String(m.km).replace('.', german() ? ',' : '.')} km`, m.year ? String(m.year) : undefined].filter(Boolean).join(', ')
/** Kleine Fassung desselben Bildes. Wikimedia bietet feste Breiten an. */
export const small = (url: string) => url.replace(/\/\d+px-/, '/330px-')

/** Foto erst laden, wenn die Karte ins Bild kommt */
function useSeen<E extends Element>() {
  const ref = useRef<E>(null)
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    if (seen || !ref.current) return
    const o = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) setSeen(true) }, { rootMargin: '160px' })
    o.observe(ref.current)
    return () => o.disconnect()
  }, [seen])
  return [ref, seen] as const
}
function MarkCard({ m, at, past, onOpen }: { m: Landmark; at?: number; past?: boolean; onOpen(): void }) {
  const t = useT()
  const [ref, seen] = useSeen<HTMLLIElement>()
  const [bad, setBad] = useState(false)
  const q = useApi<Photo>(seen && !settings.get().demo ? 'photo' : null, { title: m.wiki, files: m.pic })
  const shot = q.data?.shots[0]
  return (
    <li ref={ref} className={past ? 'is-past' : ''}>
      <button type="button" onClick={onOpen} aria-label={`${m.name}: ${t('info')}`}>
        <span className={`mark-photo is-${m.kind}`}>{shot && !bad ? <img src={small(shot.image)} alt="" loading="lazy" decoding="async" onError={() => setBad(true)} /> : <Icon name={MARK_ICON[m.kind]} size={34} />}<i><Icon name="info" size={18} /></i></span>
        <b>{m.name}</b>
        <small>{[markFacts(m, t('markBuilding')), past ? t('mkPassed') : at !== undefined ? t('mkAhead', { n: Math.round(at) }) : undefined].filter(Boolean).join(', ')}</small>
      </button>
    </li>
  )
}

/** Tunnel, Brücken, Seen und Burgen, an denen dieser Zug wirklich vorbeikommt */
export function AlongLine({ legs, range, done }: { legs: Pick<TripLeg, 'calls' | 'polyline'>[]; /** Kilometer von Ein- und Ausstieg */ range?: [number, number]; /** Schon gefahrene Kilometer seit dem Einstieg */ done?: number }) {
  const t = useT()
  const [open, setOpen] = useState<Landmark>()
  const [a, b] = range ?? [0, Infinity]
  const list = useMemo(() => legs.flatMap((l) => passing(pathOf(l).path).filter((h) => h.at >= a - 1 && h.at <= b + 1).map((h) => ({ ...h, at: legs.length > 1 ? undefined : Math.max(0, h.at - a) }))).filter((x, i, all) => all.findIndex((y) => y.mark.id === x.mark.id) === i), [legs, a, b])
  if (!list.length) return null
  // Während der Fahrt kommt zuerst, was noch vor einem liegt
  const past = (x: { at?: number }) => done !== undefined && x.at !== undefined && x.at < done
  const sorted = done === undefined ? list : [...list.filter((x) => !past(x)), ...list.filter(past)]
  return (
    <section className="block">
      <h2>{t('mkAll')}</h2>
      <p className="block-sub">{t('mkHint')}</p>
      <ul className="mark-cards">
        {sorted.map((x) => <MarkCard key={x.mark.id} m={x.mark} at={x.at === undefined ? undefined : done !== undefined && Number.isFinite(done) && !past(x) ? x.at - done : x.at} past={past(x)} onOpen={() => setOpen(x.mark)} />)}
      </ul>
      {open ? <MarkSheet m={open} onClose={() => setOpen(undefined)} /> : null}
    </section>
  )
}
export function MarkSheet({ m, onClose, onView }: { m: Landmark; onClose(): void; onView?(): void }) {
  const t = useT()
  const s = settings.get()
  const q = useApi<Photo>(s.demo ? null : 'photo', { title: m.wiki, files: m.pic })
  return (
    <Sheet title={m.name} onClose={onClose} footer={onView ? <button type="button" className="button is-main" onClick={onView}>{t('view3d')}</button> : <a className="button is-main" href={href('/karte', { ort: m.id })}>{t('view3d')}</a>}>
      <Picture shot={q.data?.shots[0]} alt={m.name} />
      <p className="look-name"><span>{markFacts(m, t('markBuilding'))}</span></p>
      <p>{german() ? m.note : m.noteEn}</p>
      {q.data?.page ? <p className="quiet-link"><a href={q.data.page} target="_blank" rel="noreferrer">Wikipedia</a></p> : null}
    </Sheet>
  )
}
