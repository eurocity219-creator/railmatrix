import { useRef, useState } from 'react'
import type { Coach, Formation, Photo, Shot, Trip } from '../../shared/types.ts'
import { type Rolling, rolling, vagonweb, type View, viewOf } from '../../shared/rolling.ts'
import { hasZone, newRailjet, type Zones, zonesOf } from '../../shared/zones.ts'
import { useApi } from '../lib/api.ts'
import { type Key, type T, useT } from '../lib/i18n.ts'
import { tap } from '../lib/touch.ts'
import { ASK, ZoneText } from './Facts.tsx'
import { Icon } from './icons.tsx'
import { Sheet } from './ui.tsx'
import { ZoneArt } from './ZoneArt.tsx'

const VIEW: Record<View, Key> = { out: 'vOut', second: 'class2', first: 'class1', business: 'oBusiness', bistro: 'oRestaurant', bike: 'oBike', family: 'oFamily', quiet: 'oQuiet', couchette: 'vCouchette', cabin: 'vCabin' }

function Credit({ shot }: { shot: Shot }) {
  const t = useT()
  return <><a href={shot.file ?? 'https://commons.wikimedia.org'} target="_blank" rel="noreferrer">{t('photoBy', { s: shot.author ?? 'Wikimedia Commons' })}</a>, {shot.licenseUrl ? <a href={shot.licenseUrl} target="_blank" rel="noreferrer">{shot.license}</a> : shot.license}</>
}
export function Picture({ shot, alt }: { shot?: Shot | null; alt: string }) {
  const [bad, setBad] = useState(false)
  if (!shot || bad) return null
  return (
    <figure className="picture">
      <img src={shot.image} alt={alt} width={shot.width} height={shot.height} loading="lazy" decoding="async" onError={() => setBad(true)} />
      <figcaption><Credit shot={shot} /></figcaption>
    </figure>
  )
}
/** Fotos zum Durchwischen: außen, dann die Klassen und der Speisewagen */
function Gallery({ list, name }: { list: { view: View; shot: Shot }[]; name: string }) {
  const t = useT()
  const [at, setAt] = useState(0)
  const [bad, setBad] = useState<string[]>([])
  const box = useRef<HTMLUListElement>(null)
  const shown = list.filter((x) => !bad.includes(x.shot.image))
  if (!shown.length) return null
  const now = shown[Math.min(at, shown.length - 1)]
  const move = (i: number) => box.current?.scrollTo({ left: i * box.current.clientWidth, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  return (
    <div className="gallery">
      <ul ref={box} tabIndex={0} aria-label={t('photos', { s: name })} onScroll={(e) => {
        const i = Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth))
        if (i !== at) { setAt(i); tap() }
      }}>
        {shown.map((x) => <li key={x.shot.image}><img src={x.shot.image} alt={`${name}, ${t(VIEW[x.view])}`} loading="lazy" decoding="async" onError={() => setBad((b) => [...b, x.shot.image])} /></li>)}
      </ul>
      {shown.length > 1 ? <div className="gallery-tabs" role="group" aria-label={t('photos', { s: name })}>{shown.map((x, i) => <button key={x.view} type="button" aria-pressed={x === now} onClick={() => move(i)}>{t(VIEW[x.view])}</button>)}</div> : null}
      <p className="gallery-credit"><Credit shot={now.shot} /></p>
    </div>
  )
}

const OFFER: Record<string, Key> = { restaurant: 'oRestaurant', bistro: 'oRestaurant', family: 'oFamily', wheelchair: 'oWheelchair', bike: 'oBike', bicycle: 'oBike', quiet: 'oQuiet', toilet: 'oToilet', air: 'oAir', power: 'oPower', luggage: 'oLuggage', priority: 'oPriority', pet: 'oPet', business: 'oBusiness' }
const offers = (c: Coach, t: T) => [...new Set([...(/^(restaurant|family|quiet)$/.test(c.type) ? [c.type] : []), ...c.offers].map((o) => OFFER[o.toLowerCase()]).filter(Boolean))].map((k) => t(k))
/** Ruhe und Familie sollen schon in der Reihe auffallen */
const marks = (c: Coach) => (['quiet', 'family'] as const).filter((m) => hasZone(c, m))
const isLoco = (c: Coach) => c.type === 'locomotive'

/** Foto, Eckdaten und Wagen. Sagt immer dazu, ob es der heutige Zug ist oder nur der übliche. */
export function TrainLook({ trip, formation }: { trip: Trip; formation?: Formation }) {
  const t = useT()
  const [open, setOpen] = useState<number>()
  const land = trip.calls[0]?.country
  // Über den Brenner fährt der neue Railjet. Bild und Reihung des alten wären dort falsch.
  const fresh = newRailjet(trip)
  const r = fresh ? { wiki: 'Railjet', name: 'Railjet der neuen Generation', cars: 9 } as Rolling : rolling(trip.line, land)
  const q = useApi<Photo>(r && !fresh && !trip.demo ? 'photo' : null, { title: r?.wiki, files: r?.pics && Object.values(r.pics).join('|') })
  const views = Object.keys(r?.pics ?? {}) as View[]
  const shots = (q.data?.shots ?? []).flatMap((shot, i) => (shot ? [{ view: views[i] ?? 'out', shot }] : []))
  const day = (trip.calls[0]?.dep ?? trip.calls[0]?.arr)?.plan.slice(0, 10)
  const link = trip.demo || !day ? undefined : vagonweb(trip.line, day, land)
  const coaches = formation?.coaches ?? r?.coaches
  if (!r && !coaches && !link) return null
  const typical = !formation
  const seats = formation?.coaches.reduce((n, c) => n + (c.seats?.first ?? 0) + (c.seats?.second ?? 0), 0)
  return (
    <section className="block is-look">
      <h2>{t('look')}</h2>
      {r ? <>
        <Gallery list={shots} name={r.name} />
        <p className="look-name"><b>{r.name}</b><span>{[r.maker, r.since && t('lookSince', { n: r.since }), r.cars && typical && t('lookCars', { n: r.cars }), r.kmh && t('lookKmh', { n: r.kmh })].filter(Boolean).join(', ')}</span></p>
        <p className="block-sub">{t('lookTypical')}</p>
      </> : null}
      {coaches?.length ? <>
        <h3>{t('wagons')}</h3>
        <p className="block-sub">{typical || formation?.planned ? t('wagonTypical') : `${t('wagonToday')}: ${formation!.station}${formation!.track ? `, ${t('track')} ${formation!.track}` : ''}${seats ? `, ${t('seats', { n: seats })}` : ''}`}</p>
        <ol className="coaches">
          {coaches.map((c, i) => (
            <li key={i} className={`coach${c.classes.includes(1) ? ' is-first' : ''}${isLoco(c) ? ' is-loco' : ''}${c.closed ? ' is-closed' : ''}${i === 0 ? ' is-head' : ''}${i === coaches.length - 1 ? ' is-tail' : ''}`}>
              <button type="button" onClick={() => setOpen(i)} aria-label={[isLoco(c) ? t('wagonLoco') : c.number && t('wagon', { n: c.number }), ...c.classes.map((k) => t(k === 1 ? 'class1' : 'class2')), ...offers(c, t)].filter(Boolean).join(', ')}>
                <small>{c.sector && c.sector !== coaches[i - 1]?.sector ? c.sector : '\u00a0'}</small>
                <span>{isLoco(c) ? <Icon name="train" size={18} /> : c.type === 'restaurant' ? <Icon name="food" size={18} /> : c.classes.join('/') || '•'}</span>
                {coaches.some((x) => x.number) ? <b>{c.number ?? '\u00a0'}</b> : null}
                <i className="coach-marks">{marks(c).map((m) => <Icon key={m} name={m} size={19} />)}</i>
              </button>
            </li>
          ))}
        </ol>
      </> : null}
      {link ? <a className="ext-link" href={link} target="_blank" rel="noreferrer"><span><b>{t('vagonweb')}</b><small>{t('vagonwebHint')}</small></span><Icon name="out" size={20} /></a> : null}
      {open !== undefined && coaches?.[open] ? <CoachSheet c={coaches[open]} n={open + 1} typical={typical} zones={zonesOf(trip, formation)} zoneShot={shots.find((x) => marks(coaches[open]).some((m) => m === x.view))?.shot} shot={shots.find((x) => x.view === viewOf(coaches[open], r?.pics))?.shot} name={r?.name ?? trip.line.name} onClose={() => setOpen(undefined)} t={t} /> : null}
    </section>
  )
}

function CoachSheet({ c, n, typical, zones, zoneShot, shot, name, onClose, t }: { c: Coach; n: number; typical: boolean; zones: Zones; zoneShot?: Shot; shot?: Shot; name: string; onClose(): void; t: T }) {
  const list = offers(c, t)
  const zone = marks(c)[0]
  const facts = [c.classes.map((k) => t(k === 1 ? 'class1' : 'class2')).join(', '), c.sector && `${t('sector')} ${c.sector}`, c.model, c.length && t('meter', { n: c.length }), c.id && t('vehicleId', { s: c.id })].filter(Boolean)
  return (
    <Sheet title={isLoco(c) ? t('wagonLoco') : c.number ? `${t('wagon', { n: c.number })}${zone ? `, ${t(zone === 'quiet' ? 'oQuiet' : 'oFamily')}` : ''}` : c.classes.map((k) => t(k === 1 ? 'class1' : 'class2')).join(', ') || t('wagon', { n })} onClose={onClose}>
      {/* In der Ruhezone zeigt das Bild auch die Ruhezone. Gibt es kein freies Foto, steht eine Zeichnung da und danach der normale Wagen. */}
      {zone ? <>{zoneShot ? <Picture shot={zoneShot} alt={`${name}, ${t(zone === 'quiet' ? 'oQuiet' : 'oFamily')}`} /> : <ZoneArt kind={zone} />}{zones[zone] ? <ZoneText zone={zones[zone]} loud={zone === 'quiet' ? zones.loud ?? ASK : undefined} t={t} /> : null}</> : shot ? <Picture shot={shot} alt={name} /> : null}
      <p className="coach-facts">{facts.join(', ')}{c.closed ? <b className="is-bad"> {t('closed')}</b> : null}</p>
      {typical ? <p className="block-sub">{t('wagonTypical')}</p> : null}
      {list.length ? <ul className="offer-chips">{list.map((o) => <li key={o}>{o}</li>)}</ul> : null}
      {zone && !zoneShot && shot ? <Picture shot={shot} alt={name} /> : null}
      {c.seats ? <SeatPlan c={c} t={t} /> : null}
    </Sheet>
  )
}

/** Zeichnet so viele Plätze, wie der Wagen hat: 2+1 in der ersten, 2+2 in der zweiten Klasse. */
function SeatPlan({ c, t }: { c: Coach; t: T }) {
  const parts = [c.seats?.first ? { n: c.seats.first, first: true } : undefined, c.seats?.second ? { n: c.seats.second, first: false } : undefined].filter((x): x is { n: number; first: boolean } => !!x)
  return (
    <div className="seat-plan">
      {parts.map((p) => (
        <section key={String(p.first)} className={p.first ? 'is-first' : ''}>
          <h3>{t(p.first ? 'class1' : 'class2')}: {t('seats', { n: p.n })}</h3>
          <div className="seat-car" aria-hidden="true" style={{ '--cols': p.first ? 3 : 4 } as React.CSSProperties}>{Array.from({ length: p.n }, (_, i) => <i key={i} />)}</div>
        </section>
      ))}
      <p className="block-sub">{t('seatsHint')}</p>
    </div>
  )
}
