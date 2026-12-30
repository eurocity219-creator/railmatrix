/**
 * Die Matrix: alle Verbindungen auf derselben Zeitachse. Die Stundenlinien laufen durch die ganze Liste,
 * so sieht man ohne Rechnen, was früher ankommt und wo man wartet.
 */
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import type { Journey, TripLeg } from '../../shared/types.ts'
import { best, changes, clock, dayDiff, span, transfer } from '../lib/format.ts'
import { type T, useT } from '../lib/i18n.ts'
import { outsidePass, needsSeat } from '../../shared/pass.ts'
import { settings } from '../lib/store.ts'
import { Icon } from './icons.tsx'
import { Time, Track, useNow } from './ui.tsx'

const HOUR = 3_600_000
const RAIL = ['highspeed', 'longdistance', 'night', 'regionalfast', 'regional', 'suburban']
export interface Axis { from: number; to: number; ticks: number[]; step: number; tz?: string }

/** Abstand der Ortszeit zu UTC in Millisekunden */
function offset(t: number, tz?: string): number {
  if (!tz) return -new Date(t).getTimezoneOffset() * 60_000
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(t).map((x) => [x.type, Number(x.value)]))
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - Math.floor(t / 60_000) * 60_000
}

export function axisFor(list: Journey[]): Axis {
  const lead = list[0]?.legs.find((l) => l.type === 'trip')
  const tz = lead?.type === 'trip' ? lead.calls[0].tz : undefined
  const from = Math.min(...list.map((j) => Math.min(Date.parse(j.dep.plan), Date.parse(best(j.dep)))))
  const to = Math.max(...list.map((j) => Math.max(Date.parse(j.arr.plan), Date.parse(best(j.arr)))))
  const hours = (to - from) / HOUR
  const step = hours <= 1.6 ? 0.25 : hours <= 3 ? 0.5 : hours <= 6 ? 1 : hours <= 12 ? 2 : hours <= 20 ? 4 : hours <= 40 ? 6 : 12
  const ms = step * HOUR
  const zone = -offset(from, tz)
  const down = (t: number) => Math.floor((t - zone) / ms) * ms + zone
  const pad = (to - from) * 0.02
  const a = from - pad
  const b = to + pad
  const ticks: number[] = []
  for (let t = down(a) + ms; t < b; t += ms) if (t - from > pad && to - t > pad) ticks.push(t)
  return { from: a, to: b, ticks, step, tz }
}
const pos = (axis: Axis, t: number) => ((t - axis.from) / (axis.to - axis.from)) * 100

const hour = (axis: Axis, t: number) => (axis.step < 1 ? clock(t, axis.tz) : clock(t, axis.tz).slice(0, 2))

/** Stunden über den Balken. Die Marke "jetzt" verdrängt eine Stunde, die ihr zu nahe kommt. */
export function AxisHead({ axis }: { axis: Axis }) {
  const t = useT()
  const now = useNow(30_000)
  const at = now > axis.from && now < axis.to ? Math.min(94, Math.max(6, pos(axis, now))) : undefined
  return (
    <div className="axis-head" aria-hidden="true">
      {axis.ticks.map((x) => {
        const p = pos(axis, x)
        return p < 3 || p > 97 || (at !== undefined && Math.abs(p - at) < 9) ? null : <span key={x} style={{ left: `${p}%` }}>{hour(axis, x)}</span>
      })}
      {at === undefined ? null : <span className="is-now" style={{ left: `${at}%` }}>{t('nowMark')}</span>}
    </div>
  )
}

/** Stundenlinien und die Linie für "jetzt". Sie liegen im Balkenband jeder Zeile und ergeben zusammen durchgehende Spalten. */
function Lines({ axis }: { axis: Axis }) {
  const now = useNow(30_000)
  return (
    <span className="lines">
      {axis.ticks.map((t) => <i key={t} className={axis.step >= 1 && clock(t, axis.tz) === '00:00' ? 'is-midnight' : undefined} style={{ left: `${pos(axis, t)}%` }} />)}
      {now > axis.from && now < axis.to ? <i className="is-now" style={{ left: `${pos(axis, now)}%` }} /> : null}
    </span>
  )
}

/** Eine Achse trägt höchstens so viel Zeit, dass die Balken lesbar bleiben. Danach beginnt eine neue. */
export function windows(list: Journey[], dayOf: (j: Journey) => string, whole = false): { day: string; list: Journey[] }[] {
  const lengths = list.map((j) => j.minutes).sort((a, b) => a - b)
  const room = Math.max(6 * 60, (lengths[lengths.length >> 1] ?? 0) * 1.6) * 60_000
  const out: { day: string; list: Journey[] }[] = []
  for (const j of list) {
    const last = out.at(-1)
    const day = dayOf(j)
    if (last && last.day === day && (whole || Math.abs(Date.parse(j.dep.plan) - Date.parse(last.list[0].dep.plan)) < room)) last.list.push(j)
    else out.push({ day, list: [j] })
  }
  return out
}

const nameWidth = (l: TripLeg) => l.line.name.length * 6.8 + 9

export function Strip({ j, axis }: { j: Journey; axis: Axis }) {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(340)
  useEffect(() => {
    const el = ref.current!
    const o = new ResizeObserver(([e]) => setWidth(e.contentRect.width))
    o.observe(el)
    return () => o.disconnect()
  }, [])
  const px = (a: number, b: number) => ((b - a) / (axis.to - axis.from)) * width
  const trips = j.legs.filter((l): l is TripLeg => l.type === 'trip')
  return (
    <div className="strip" ref={ref} aria-hidden="true">
      <Lines axis={axis} />
      {j.legs.map((l, i) => {
        if (l.type === 'walk') {
          // Wege an Anfang und Ende rutschen mit dem Zug mit
          const next = trips[0]
          const prev = trips.at(-1)
          const start = i === 0 && next ? Date.parse(best(next.calls[0].dep!)) - l.minutes * 60_000 : i === j.legs.length - 1 && prev ? Date.parse(best(prev.calls.at(-1)!.arr!)) : Date.parse(l.start)
          return l.minutes < 1 ? null : <span key={i} className="strip-walk" style={{ left: `${pos(axis, start)}%`, width: `${Math.max(0.6, pos(axis, start + l.minutes * 60_000) - pos(axis, start))}%` }} />
        }
        const dep = l.calls[0].dep!
        const arr = l.calls.at(-1)!.arr!
        const a = Date.parse(best(dep))
        const b = Date.parse(best(arr))
        const w = px(a, b)
        // Der rote Rest ist die Zeit nach der geplanten Ankunft
        const over = Math.max(0, Math.min(b - a, b - Date.parse(arr.plan)))
        return (
          <span key={i} className={`strip-bar mode-${l.line.mode}${l.cancelled ? ' is-cancelled' : ''}`} style={{ left: `${pos(axis, a)}%`, width: `max(4px, calc(${pos(axis, b) - pos(axis, a)}% - 1px))` }}>
            {over >= 120_000 && !l.cancelled ? <i className="strip-late" style={{ width: `max(3px, ${(over / (b - a || 1)) * 100}%)` }} /> : null}
            <span>{w > nameWidth(l) ? l.line.name : w > l.line.category.length * 6.6 + 6 ? l.line.category : ''}</span>
          </span>
        )
      })}
    </div>
  )
}

export interface Trouble { level: 'bad' | 'warn'; text: string }
/** Was an dieser Verbindung gerade nicht stimmt, das Wichtigste zuerst. */
export function trouble(j: Journey, t: T): Trouble | undefined {
  const trips = j.legs.filter((l): l is TripLeg => l.type === 'trip')
  const gone = trips.find((l) => l.cancelled || l.calls[0].cancelled || l.calls[0].depCancelled || l.calls.at(-1)!.cancelled || l.calls.at(-1)!.arrCancelled)
  if (gone) return { level: 'bad', text: `${gone.line.name} ${t('cancelled')}` }
  let tight: Trouble | undefined
  for (let i = 0; i < j.legs.length; i++) {
    const a = j.legs[i]
    if (a.type !== 'trip') continue
    const mid = j.legs[i + 1]
    const b = mid?.type === 'walk' ? j.legs[i + 2] : mid
    if (b?.type !== 'trip' || b.stay) continue
    const x = transfer(a, b, mid?.type === 'walk' ? mid.minutes : 0)
    const where = b.calls[0].name
    if (x.state === 'missed') return { level: 'bad', text: `${t('missed')}: ${where}` }
    if (x.state === 'tight') tight ??= { level: 'warn', text: `${t('tight')}: ${t('changeTime', { n: x.minutes })}, ${where}` }
  }
  return tight
}

export type Award = 'first' | 'fastest' | 'fewest'
/** Wer ist zuerst da, wer fährt am kürzesten, wer steigt am wenigsten um? Kaputte Verbindungen gewinnen nichts. */
export function awards(list: Journey[], t: T): Map<Journey, Award[]> {
  const ok = list.filter((j) => trouble(j, t)?.level !== 'bad' && Date.parse(best(j.dep)) > Date.now() - 60_000)
  const out = new Map<Journey, Award[]>()
  if (ok.length < 3) return out
  const win = (a: Award, value: (j: Journey) => number) => {
    const low = Math.min(...ok.map(value))
    const hits = ok.filter((j) => value(j) === low)
    // Sind viele gleich gut, sagt das Schild nichts
    if (hits.length <= Math.max(1, ok.length / 4)) for (const j of hits) out.set(j, [...(out.get(j) ?? []), a])
  }
  win('first', (j) => Date.parse(best(j.arr)))
  win('fastest', (j) => j.minutes)
  win('fewest', (j) => j.transfers)
  return out
}

export function MatrixRow({ j, axis, to, active, won, onOpen }: { j: Journey; axis: Axis; to: string; active?: boolean; won?: Award[]; onOpen(): void }) {
  const t = useT()
  const trips = useMemo(() => j.legs.filter((l): l is TripLeg => l.type === 'trip'), [j])
  const from = trips[0]?.calls[0]
  const end = trips.at(-1)?.calls.at(-1)
  const board = trips.find((x) => RAIL.includes(x.line.mode))?.calls[0]
  const issue = trouble(j, t)
  const days = dayDiff(best(j.dep), best(j.arr), from?.tz, end?.tz)
  const live = trips.some((x) => x.live)
  const { pass } = useSyncExternalStore(settings.subscribe, settings.get)
  const seats = pass ? trips.filter(needsSeat).length : 0
  const foreign = pass ? trips.find((x) => outsidePass(x.line)) : undefined
  // Stehen alle Namen schon in den Balken, braucht es sie darunter nicht noch einmal
  const scale = 330 / (axis.to - axis.from)
  const named = trips.every((l) => (Date.parse(best(l.calls.at(-1)!.arr!)) - Date.parse(best(l.calls[0].dep!))) * scale > nameWidth(l))
  const names = trips.map((x) => x.line.name).filter((n, i, all) => n !== all[i - 1]).join(', ')
  return (
    <li className={`matrix-row${issue?.level === 'bad' ? ' is-gone' : ''}`}>
      <a href={to} onClick={onOpen} aria-current={active ? 'true' : undefined}>
        <div className="matrix-times">
          <Time m={j.dep} tz={from?.tz} big />
          <span className="dash" aria-hidden="true" />
          <Time m={j.arr} tz={end?.tz} big />
          {days > 0 ? <sup className="plus-day" title={t('tomorrow', { n: days })}>+{days}</sup> : null}
          {board && (board.track || board.planTrack) ? <span className="matrix-track"><span aria-hidden="true">{t('trackShort')}</span><Track now={board.track} plan={board.planTrack} /></span> : null}
          <span className="matrix-facts">
            <b>{span(j.minutes, t)}</b>
            <span>{changes(j.transfers, t)}</span>
          </span>
        </div>
        <Strip j={j} axis={axis} />
        <div className="matrix-foot">
          {won?.map((a) => <span key={a} className="award">{t(a)}</span>)}
          <span className={named ? 'visually-hidden' : 'matrix-trains'}>{names}</span>
          {issue ? <span className={`issue is-${issue.level}`}><Icon name="warn" size={15} />{issue.text}</span> : !live ? <span className="issue is-plan">{t('byPlan')}</span> : null}
          {foreign ? <span className="issue is-bad">{foreign.line.name}: {t('notInPass')}</span> : seats ? <span className="issue is-plan">{t(seats === 1 ? 'seats1' : 'seatsN', { n: seats })}</span> : null}
        </div>
      </a>
    </li>
  )
}
