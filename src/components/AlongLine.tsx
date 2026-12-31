import { useMemo, useState } from 'react'
import { type Landmark, passing } from '../../shared/landmarks.ts'
import type { Photo, TripLeg } from '../../shared/types.ts'
import { useApi } from '../lib/api.ts'
import { useT } from '../lib/i18n.ts'
import { href } from '../lib/router.ts'
import { settings } from '../lib/store.ts'
import { pathOf } from '../lib/track.ts'
import { Icon } from './icons.tsx'
import { Picture } from './TrainLook.tsx'
import { Sheet } from './ui.tsx'

export const MARK_ICON = { tunnel: 'tunnel', bridge: 'bridge', line: 'train', pass: 'mount', view: 'eye' } as const
export const markFacts = (m: Landmark, building: string) => [m.building ? building : undefined, m.km && `${String(m.km).replace('.', settings.get().lang === 'en' ? '.' : ',')} km`, m.year ? String(m.year) : undefined].filter(Boolean).join(', ')

/** Berühmte Tunnel, Brücken und Strecken, die dieser Zug wirklich befährt */
export function AlongLine({ legs }: { legs: Pick<TripLeg, 'calls' | 'polyline'>[] }) {
  const t = useT()
  const [open, setOpen] = useState<Landmark>()
  const list = useMemo(() => {
    let km = 0
    return legs.flatMap((l) => {
      const { path } = pathOf(l)
      const base = km
      const hits = passing(path)
      km += l.calls.length ? hits.at(-1)?.at ?? 0 : 0
      return hits.map((h) => ({ ...h, at: legs.length > 1 ? undefined : base + h.at }))
    }).filter((x, i, all) => all.findIndex((y) => y.mark.id === x.mark.id) === i)
  }, [legs])
  if (!list.length) return null
  return (
    <section className="block">
      <h2>{t('marks')}</h2>
      <ul className="marks">
        {list.map(({ mark, at }) => (
          <li key={mark.id}><button type="button" onClick={() => setOpen(mark)}>
            <i className={`mark-icon is-${mark.kind}`}><Icon name={MARK_ICON[mark.kind]} size={20} /></i>
            <span><b>{mark.name}</b><small>{[markFacts(mark, t('markBuilding')), at ? t('marksKm', { n: Math.round(at) }) : undefined].filter(Boolean).join(', ')}</small></span><Icon name="next" size={18} />
          </button></li>
        ))}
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
      <p>{s.lang === 'en' ? m.noteEn : m.note}</p>
      {q.data?.page ? <p className="quiet-link"><a href={q.data.page} target="_blank" rel="noreferrer">Wikipedia</a></p> : null}
    </Sheet>
  )
}
