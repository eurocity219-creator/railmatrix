/** Gut zu wissen: Sitzplatz, Gepäck, Pass, Bahn, Zugname. Eine Zeile je Punkt, das i öffnet mehr. */
import { type ReactNode, useState, useSyncExternalStore } from 'react'
import { operatorInfo, type OperatorInfo } from '../../shared/operators.ts'
import { passRule, seatRule } from '../../shared/pass.ts'
import { trainNames, type TrainName as Name } from '../../shared/trainnames.ts'
import type { Formation, Photo, TripLeg } from '../../shared/types.ts'
import { type Zone, zonesOf } from '../../shared/zones.ts'
import { useApi } from '../lib/api.ts'
import { german, type Key, type T, useT } from '../lib/i18n.ts'
import { settings } from '../lib/store.ts'
import { Icon, type IconName } from './icons.tsx'
import { Picture } from './TrainLook.tsx'
import { Sheet } from './ui.tsx'

const pick = (x: { de: string; en: string }) => (german() ? x.de : x.en)
/** Kleines i. Die Fläche zum Tippen ist trotzdem groß genug. */
export function InfoDot({ label, onClick }: { label: string; onClick(): void }) {
  return <button type="button" className="info-dot" aria-label={label} title={label} onClick={onClick}><Icon name="info" size={18} /></button>
}

function OneName({ n }: { n: Name }) {
  const q = useApi<Photo>(settings.get().demo || !(n.wiki || n.wikiEn) ? null : 'photo', { title: n.wiki ?? `en:${n.wikiEn}` })
  return (
    <article className="name-card">
      <Picture shot={q.data?.shots[0]} alt={n.name} />
      <h3>{n.name}</h3>
      <p>{pick(n)}</p>
      {q.data?.page ? <p className="quiet-link"><a href={q.data.page} target="_blank" rel="noreferrer">Wikipedia</a></p> : null}
    </article>
  )
}
/** Der Zugname, klein, mit Erklärung und Foto dahinter */
export function NameTag({ title }: { title?: string }) {
  const t = useT()
  const [open, setOpen] = useState(false)
  if (!title) return null
  const list = trainNames(title)
  return (
    <>
      <button type="button" className="name-tag" onClick={() => setOpen(true)} aria-label={`${title}: ${t('info')}`}>{title}<Icon name="info" size={15} /></button>
      {open ? <Sheet title={title} onClose={() => setOpen(false)}>{list.length ? list.map((n) => <OneName key={n.name} n={n} />) : null}<p className="block-sub">{t('fcNameText')}</p></Sheet> : null}
    </>
  )
}

function Row({ icon, label, value, bad, more, title }: { icon: IconName; label: string; value: string; bad?: boolean; more?: ReactNode; title?: string }) {
  const t = useT()
  const [open, setOpen] = useState(false)
  return (
    <li className={bad ? 'is-must' : ''}>
      <Icon name={icon} size={22} />
      <span><small>{label}</small><b>{value}</b></span>
      {more ? <InfoDot label={`${label}: ${t('info')}`} onClick={() => setOpen(true)} /> : null}
      {open ? <Sheet title={title ?? label} onClose={() => setOpen(false)}>{more}</Sheet> : null}
    </li>
  )
}
const Src = ({ o, t }: { o?: OperatorInfo; t: T }) => (o?.source ? <p className="block-sub"><a href={o.source.url} target="_blank" rel="noreferrer">{t('fcSource', { s: o.source.name, t: o.checked ?? '' })}</a></p> : null)

/** Wo die Bahn keinen eigenen Weg nennt, hilft nur das Personal */
export const ASK: { de: string; en: string; link?: string } = { de: 'Frag das Zugpersonal, ob es kurz an die Ruhe erinnern kann. Das ist angenehmer, als selbst zu streiten.', en: 'Ask the crew to remind people. That is easier than arguing yourself.' }
export function ZoneText({ zone, now, loud, t }: { zone: Zone; now?: string; loud?: typeof ASK; t: T }) {
  return (
    <>
      <p className="zone-where"><b>{now ? `${now}. ${t('wagonToday')}` : pick(zone.where)}</b></p>
      <p>{pick(zone.rules)}</p>
      {loud ? <><h3 className="zone-loud">{t('znLoud')}</h3><p>{pick(loud)}</p>{loud.link ? <p><a className="button" href={loud.link} target="_blank" rel="noreferrer">{loud.link.replace('https://', '')}<Icon name="out" size={18} /></a></p> : null}</> : null}
      <p className="block-sub"><a href={zone.source.url} target="_blank" rel="noreferrer">{t('fcSource', { s: zone.source.name, t: '31.12.2026' })}</a></p>
    </>
  )
}

const SEAT: Record<string, Key> = { must: 'fcSeatMust', can: 'fcSeatCan', none: 'fcSeatNone', unknown: 'fcSeatUnknown' }
export function Facts({ leg, title, formation }: { leg: TripLeg; title?: boolean; formation?: Formation }) {
  const t = useT()
  const { pass } = useSyncExternalStore(settings.subscribe, settings.get)
  if (/^(bus|coach|tram|subway|walk|cable)$/.test(leg.line.mode)) return null
  const o = operatorInfo(leg.line)
  const seat = seatRule(leg)
  const rule = passRule(leg)
  const site = o ? <p><a className="button" href={o.site} target="_blank" rel="noreferrer">{t('fcSite')}<Icon name="out" size={18} /></a></p> : null
  const zones = zonesOf(leg, formation)
  const names = leg.line.title ? trainNames(leg.line.title) : []
  return (
    <section className="block is-facts">
      {title === false ? null : <h2>{t('lvInfo')}</h2>}
      <ul className="fact-list">
        <Row icon="seat" label={t('fcSeat')} value={t(SEAT[seat.rule])} bad={seat.rule === 'must'} more={o ? <><p>{t(SEAT[seat.rule])}. {t('hp5t')}</p>{site}</> : undefined} />
        {(['quiet', 'family'] as const).map((k) => {
          const [zone, cars] = [zones[k], zones.today[k]]
          if (!zone && !cars.length) return null
          const now = cars.length ? t('wagon', { n: cars.join(', ') }) : undefined
          return <Row key={k} icon={k} label={t(k === 'quiet' ? 'oQuiet' : 'oFamily')} value={now ?? pick(zone!.where)} more={zone ? <ZoneText zone={zone} now={now} loud={k === 'quiet' ? zones.loud ?? ASK : undefined} t={t} /> : undefined} />
        })}
        {pass && rule ? <Row icon="tag" label={t('fcPass')} value={t(rule === 'no' ? 'fcPassNo' : rule === 'fee' ? 'fcPassFee' : 'fcPassOk')} bad={rule !== 'ok'} /> : null}
        <Row icon="bag" label={t('fcBag')} value={o?.bag ? pick(o.bag) : t('fcBagFree')} bad={o?.bag?.limited && /€|£|kg|Frei|Free/.test(o.bag.en + o.bag.de) || undefined} more={o ? <><p>{o.bag ? pick(o.bag) : t('fcBagFree')}</p><Src o={o.bag ? o : undefined} t={t} />{site}</> : undefined} />
        {o?.before ? <Row icon="clock" label={t('fcBefore')} value={pick(o.before)} bad more={<><p>{pick(o.before)}</p><Src o={o} t={t} /></>} /> : null}
        {o ? <Row icon="train" label={t('fcOperator')} value={o.name} more={<><p>{pick(o.about)}</p>{site}</>} /> : leg.line.operator ? <Row icon="train" label={t('fcOperator')} value={leg.line.operator} /> : null}
        {leg.line.title ? <Row icon="spark" label={t('fcName')} value={leg.line.title} title={leg.line.title} more={names.length ? <>{names.map((n) => <OneName key={n.name} n={n} />)}</> : <p>{t('fcNameText')}</p>} /> : null}
      </ul>
    </section>
  )
}
