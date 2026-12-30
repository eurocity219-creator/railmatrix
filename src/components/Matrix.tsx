/**
 * Die Matrix: alle Verbindungen auf derselben Zeitachse. Die Stundenlinien laufen durch die ganze Liste,
 * so sieht man ohne Rechnen, was früher ankommt und wo man wartet.
 */
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import type { Journey, TripLeg } from '../../shared/types.ts'
import { best, changes, clock, dayDiff, late, span, transfer } from '../lib/format.ts'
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

export function AxisHead({ axis }: { axis: Axis }) {
  return (
    <div className="axis-head" aria-hidden="true">
      {axis.ticks.map((t) => {
        const p = pos(axis, t)
        return p < 3 || p > 97 ? null : <span key={t} style={{ left: `${p}%` }}>{axis.step < 1 ? clock(t, axis.tz) : clock(t, axis.tz).slice(0, 2)}</span>
      })}
    </div>
  )
}

/** Stundenlinien und die Linie für "jetzt" hinter allen Zeilen */
export function AxisGrid({ axis }: { axis: Axis }) {
  const now = useNow(30_000)
  return (
    <div className="axis-grid" aria-hidden="true">
      {axis.ticks.map((t) => <i key={t} className={axis.step >= 1 && clock(t, axis.tz) === '00:00' ? 'is-midnight' : undefined} style={{ left: `${pos(axis, t)}%` }} />)}
      {now > axis.from && now < axis.to ? <i className="is-now" style={{ left: `${pos(axis, now)}%` }} /> : null}
    </div>
  )
}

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
        const shifted = Math.abs(late(arr) ?? 0) >= 2 || Math.abs(late(dep) ?? 0) >= 2
        const w = px(a, b)
        const full = l.line.name.length * 6.6 + 8
        return (
          <span key={i} className="strip-leg">
            {shifted ? <span className="strip-plan" style={{ left: `${pos(axis, Date.parse(dep.plan))}%`, width: `${pos(axis, Date.parse(arr.plan)) - pos(axis, Date.parse(dep.plan))}%` }} /> : null}
            <span className={`strip-bar mode-${l.line.mode}${l.cancelled ? ' is-cancelled' : ''}`} style={{ left: `${pos(axis, a)}%`, width: `max(4px, calc(${pos(axis, b) - pos(axis, a)}% - 1px))` }}>
              {w > full ? l.line.name : w > l.line.category.length * 6.6 + 6 ? l.line.category : ''}
            </span>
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
  const gone = trips.find((l) => l.cancelled || l.calls[0].cancelled || l.calls.at(-1)!.cancelled)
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

export function MatrixRow({ j, axis, to, active, onOpen }: { j: Journey; axis: Axis; to: string; active?: boolean; onOpen(): void }) {
  const t = useT()
  const trips = useMemo(() => j.legs.filter((l): l is TripLeg => l.type === 'trip'), [j])
  const first = trips[0]
  const board = trips.find((x) => RAIL.includes(x.line.mode))?.calls[0]
  const issue = trouble(j, t)
  const days = dayDiff(best(j.dep), best(j.arr))
  const gone = issue?.level === 'bad'
  const live = trips.some((x) => x.live)
  const { pass } = useSyncExternalStore(settings.subscribe, settings.get)
  const seats = pass ? trips.filter(needsSeat).length : 0
  const foreign = pass ? trips.find((x) => outsidePass(x.line)) : undefined
  return (
    <li className={`matrix-row${gone ? ' is-gone' : ''}`}>
      <a href={to} onClick={onOpen} aria-current={active ? 'true' : undefined}>
        <div className="matrix-times">
          <Time m={j.dep} tz={first?.calls[0].tz} big />
          <span className="dash" aria-hidden="true" />
          <Time m={j.arr} tz={trips.at(-1)?.calls.at(-1)!.tz} big />
          {days > 0 ? <sup className="plus-day" title={t('tomorrow', { n: days })}>+{days}</sup> : null}
          <span className="matrix-facts">
            <b>{span(j.minutes, t)}</b>
            <span>{changes(j.transfers, t)}</span>
          </span>
        </div>
        <Strip j={j} axis={axis} />
        <div className="matrix-foot">
          <span className="matrix-trains">{trips.map((x) => x.line.name).filter((n, i, all) => n !== all[i - 1]).join(', ')}</span>
          {issue ? <span className={`issue is-${issue.level}`}><Icon name="warn" size={15} />{issue.text}</span> : !live ? <span className="issue is-plan">{t('planOnly')}</span> : null}
          {foreign ? <span className="issue is-bad">{foreign.line.name}: {t('notInPass')}</span> : seats ? <span className="issue is-plan">{t(seats === 1 ? 'seats1' : 'seatsN', { n: seats })}</span> : null}
          {board && (board.track || board.planTrack) ? <span className="matrix-track"><span aria-hidden="true">{t('trackShort')} </span><Track now={board.track} plan={board.planTrack} /></span> : null}
        </div>
      </a>
    </li>
  )
}
