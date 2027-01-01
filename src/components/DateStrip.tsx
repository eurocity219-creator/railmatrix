/** Tage zum Durchwischen, wie beim Flugbuchen. Die Uhrzeit bleibt beim Wechsel gleich. */
import { useEffect, useRef } from 'react'
import { fromLocalInput, toLocalInput } from '../lib/format.ts'
import { locale, useT } from '../lib/i18n.ts'

const DAY = 86_400_000
export function DateStrip({ time, tz, onPick }: { time?: string; tz?: string; onPick(time?: string): void }) {
  const t = useT()
  const box = useRef<HTMLUListElement>(null)
  const today = toLocalInput(Date.now(), tz).date
  const chosen = toLocalInput(time ? Date.parse(time) : Date.now(), tz)
  // Mittags rechnen, damit die Zeitumstellung keinen Tag verschluckt
  const noon = (d: string) => Date.parse(`${d}T12:00:00Z`)
  const start = Math.min(noon(today), noon(chosen.date))
  const days = Array.from({ length: 21 }, (_, i) => new Date(start + i * DAY).toISOString().slice(0, 10))
  if (!days.includes(chosen.date)) days.push(chosen.date)
  const week = new Intl.DateTimeFormat(locale(), { weekday: 'short', timeZone: 'UTC' })
  const full = new Intl.DateTimeFormat(locale(), { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })
  const month = new Intl.DateTimeFormat(locale(), { month: 'short', timeZone: 'UTC' })
  useEffect(() => {
    const el = box.current?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (el && box.current) box.current.scrollLeft = el.offsetLeft - box.current.clientWidth / 2 + el.offsetWidth / 2
  }, [chosen.date])
  return (
    <ul className="days" ref={box} aria-label={t('date')}>
      {days.map((d, i) => (
        <li key={d}>
          <button type="button" aria-pressed={d === chosen.date} aria-label={d === today ? t('day0') : full.format(noon(d))} onClick={() => { if (d !== chosen.date) onPick(d === today ? undefined : new Date(fromLocalInput(d, chosen.time, tz)).toISOString()) }}>
            <span>{d === today ? t('day0') : week.format(noon(d)).replace(/\.$/, '')}</span>
            <b>{Number(d.slice(8))}{i === 0 || d.endsWith('-01') ? <small>{month.format(noon(d)).replace(/\.$/, '')}</small> : null}</b>
          </button>
        </li>
      ))}
    </ul>
  )
}
