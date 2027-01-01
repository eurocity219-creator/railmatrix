/** Die Fahrt auf einen Blick, wie die Bordkarte einer Fluglinie: wann, wo, wie weit, wie lange noch. */
import type { ReactNode } from 'react'
import { liveView, type LiveView } from '../../shared/live.ts'
import type { Call, Moment, TripLeg } from '../../shared/types.ts'
import { best, clock, day, shortName, span } from '../lib/format.ts'
import { type T, useT } from '../lib/i18n.ts'
import { Icon } from './icons.tsx'
import { TrainName, useNow } from './ui.tsx'

const km = (n: number) => (n < 10 ? Math.round(n * 10) / 10 : Math.round(n)).toLocaleString(document.documentElement.lang || 'de')

/** Ein Satz, was jetzt zu tun ist. So klar, dass es auch beim ersten Mal reicht. */
export function doNow(v: LiveView, t: T): { head: string; text?: string } {
  const g = v.from.track ?? v.from.planTrack
  const n = span(v.toDep, t)
  const s = shortName(v.from.name)
  const when = (c?: Call) => { const m = c?.arr ?? c?.dep; return m ? clock(best(m), c!.tz) : '' }
  switch (v.phase) {
    case 'cancelled': return { head: t('lvCancelled'), text: t('lvCancelledSub') }
    case 'later': return { head: t('lvBe', { t: clock(Date.parse(best(v.from.dep!)) - 15 * 60_000, v.from.tz) }), text: v.toDep > 1440 ? `${s}, ${day(best(v.from.dep!), t, true, v.from.tz)}` : t('lvBeSub', { s, n }) }
    case 'soon': return g ? { head: t('lvGo', { g }), text: t('lvGoSub', { n }) } : { head: t('lvGoNone'), text: t('lvGoSub', { n }) }
    case 'board': return { head: t(v.toDep > 7 ? (g ? 'lvGo' : 'lvGoNone') : 'lvBoard', { g: g ?? '' }), text: v.toDep > 7 ? t('lvGoSub', { n }) : t(g ? 'lvBoardSub' : 'lvBoardSubNone', { g: g ?? '', n }) }
    case 'done': return { head: t('lvDone'), text: t('lvDoneSub', { k: km(v.km), t: span(Math.round((Date.parse(best((v.to.arr ?? v.to.dep)!)) - Date.parse(best((v.from.dep ?? v.from.arr)!))) / 60_000), t) }) }
    case 'halt': return { head: t('lvHalt', { s: shortName(v.next?.name ?? '') }), text: t('lvHaltSub', { t: v.next?.dep ? clock(best(v.next.dep), v.next.tz) : '' }) }
    default:
      if (v.toArr <= 8) return { head: t('lvOff'), text: t('lvOffSub', { s: shortName(v.to.name), n: span(v.toArr, t) }) }
      return { head: t('lvRide'), text: v.stopsLeft <= 1 ? t('lvRideLast', { s: shortName(v.to.name), t: when(v.to) }) : t('lvRideSub', { s: shortName(v.next?.name ?? ''), t: when(v.next), z: shortName(v.to.name) }) }
  }
}

/** Ort und Uhrzeit auf der blauen Karte. Groß steht, was heute gilt. */
export function End({ c, m, side, t }: { c: Pick<Call, 'name' | 'tz'>; m?: Moment; side: 'from' | 'to'; t: T }) {
  const moved = m?.live && Math.abs(Date.parse(m.live) - Date.parse(m.plan)) >= 60_000
  const later = moved && Date.parse(m.live!) > Date.parse(m.plan)
  return (
    <div className={`live-end is-${side}`}>
      <b>{shortName(c.name)}</b>
      <span className={`live-clock${moved ? (later ? ' is-late' : ' is-early') : ''}`}>{m ? clock(best(m), c.tz) : ''}</span>
      <small>{m && moved ? <>{t('lvPlan', { t: '' })}<s>{clock(m.plan, c.tz)}</s></> : null}</small>
    </div>
  )
}

function Pill({ leg, v, t }: { leg: TripLeg; v: LiveView; t: T }) {
  const l = v.phase === 'ride' || v.phase === 'halt' || v.phase === 'done' ? v.arrLate ?? v.depLate : v.depLate
  const [cls, text] = v.phase === 'cancelled' ? ['bad', t('cancelled')] : l === undefined ? ['none', t(leg.live ? 'lvOnTime' : 'lvNoLive')] : l >= 1 ? ['bad', t('lvLate', { n: l })] : l <= -1 ? ['good', t('lvEarly', { n: -l })] : ['good', t('lvOnTime')]
  return <span className={`live-pill is-${l === undefined && leg.live && v.phase !== 'cancelled' ? 'good' : cls}`}>{text}</span>
}

/** Gleis und Sektor auf einem Schild, so wie es am Bahnsteig hängt */
export function Sign({ now, plan, sector, place }: { now?: string; plan?: string; sector?: string; /** Steht darunter, wenn es nicht um den Einstieg geht */ place?: string }) {
  const t = useT()
  const track = now ?? plan
  const changed = !!(now && plan && now !== plan)
  return (
    <span className={`sign${changed ? ' is-changed' : ''}${track ? '' : ' is-open'}${track && track.length > 3 ? ' is-long' : ''}`}>
      <small>{t('lvPlatform')}</small>
      <strong>{track ?? '?'}</strong>
      {changed ? <small className="sign-was">{t('lvWas', { a: plan! })}</small> : sector ? <small>{t('lvSector')} {sector}</small> : null}
      {place ? <small>{place}</small> : null}
    </span>
  )
}

export function LivePanel({ leg, ab, an, compact, tools, sector, name }: { leg: TripLeg; ab?: string; an?: string; compact?: boolean; tools?: ReactNode; sector?: string; name?: ReactNode }) {
  const t = useT()
  const now = useNow(compact ? 15_000 : 5_000)
  const v = liveView(leg, now, ab, an)
  const go = doNow(v, t)
  const riding = v.phase === 'ride' || v.phase === 'halt' || v.phase === 'done'
  const side = riding ? v.to : v.from
  return (
    <section className={`bcard is-${v.phase}${compact ? ' is-compact' : ''}`}>
      {tools}
      <p className="live-top"><TrainName line={leg.line} />{name ?? (leg.line.title ? <span className="live-name">{leg.line.title}</span> : null)}<Pill leg={leg} v={v} t={t} /></p>
      <div className="live-ends"><End c={v.from} m={v.from.dep ?? v.from.arr} side="from" t={t} /><End c={v.to} m={v.to.arr ?? v.to.dep} side="to" t={t} /></div>
      <div className="live-track" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(v.progress * 100)} aria-label={t('lvKmDone', { n: km(v.kmDone) })}>
        <i className="live-done" style={{ width: `${v.progress * 100}%` }} />
        {v.stops.map((s, i) => <i key={i} className={`live-stop${s.at <= v.progress ? ' is-past' : ''}`} style={{ left: `${s.at * 100}%` }} />)}
        <span className="live-train" style={{ left: `${v.progress * 100}%` }}><Icon name="train" size={compact ? 16 : 20} /></span>
      </div>
      <p className="live-way">
        {v.phase === 'cancelled' ? null : riding
          ? <><span><b>{t('lvKmDone', { n: km(v.kmDone) })}</b>{t('lvGone', { t: span(v.phase === 'done' ? Math.max(0, v.gone) : v.gone, t) })}</span>{v.phase === 'done' ? null : <span><b>{t('lvKmLeft', { n: km(v.km - v.kmDone) })}</b>{t('lvLeft', { t: span(v.toArr, t) })}</span>}</>
          : <><span><b>{km(v.km)} km</b>{span(Math.max(0, v.toArr - v.toDep), t)}</span><span><b>{v.toDep > 1440 ? day(best((v.from.dep ?? v.from.arr)!), t, false, v.from.tz) : t('lvIn', { t: span(v.toDep, t) })}</b>{v.stops.length > 1 ? t('stopsN', { n: v.stops.length }) : v.stops.length ? t('stops1') : t('nonstop')}</span></>}
      </p>
      <div className="live-now" aria-live="polite">
        {v.phase === 'cancelled' || v.phase === 'done' ? <span className="sign is-mark"><Icon name={v.phase === 'done' ? 'check' : 'warn'} size={compact ? 26 : 34} /></span> : <Sign now={side.track} plan={side.planTrack} sector={riding ? v.to.sector : sector ?? v.from.sector} place={riding ? shortName(v.to.name).split(/[\s-]/)[0] : undefined} />}
        <p><strong>{go.head}</strong>{go.text ? <span>{go.text}</span> : null}{!compact && v.speed && v.phase === 'ride' ? <small>{t('lvSpeed', { n: v.speed })}</small> : null}</p>
      </div>
    </section>
  )
}
