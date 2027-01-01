import { type ReactNode, useEffect, useRef, useState } from 'react'
import type { Line, Moment } from '../../shared/types.ts'
import type { Query, RequestError } from '../lib/api.ts'
import { best, clock, late } from '../lib/format.ts'
import { type Key, useT } from '../lib/i18n.ts'
import { back } from '../lib/router.ts'
import { settings } from '../lib/store.ts'
import { Icon, type IconName, modeIcon } from './icons.tsx'

export function IconButton({ icon, label, onClick, pressed, fill }: { icon: IconName; label: string; onClick(): void; pressed?: boolean; fill?: boolean }) {
  return (
    <button type="button" className="icon-button" onClick={onClick} aria-label={label} title={label} aria-pressed={pressed}>
      <Icon name={icon} fill={fill} />
    </button>
  )
}

/** Rot fährt weit, Blau fährt nah. S-Bahnen sind rund, Nachtzüge dunkel. Bus, Bim und Schiff tragen ihr Zeichen. */
export function TrainName({ line, size, cancelled }: { line: Line; size?: 'small' | 'large'; cancelled?: boolean }) {
  const sign = /^(bus|coach|tram|ferry)$/.test(line.mode) ? modeIcon(line.mode) : undefined
  return <span className={`train-name mode-${line.mode}${size ? ` is-${size}` : ''}${cancelled ? ' is-cancelled' : ''}`}>{sign ? <Icon name={sign} size={size === 'large' ? 18 : 15} /> : null}{line.name}</span>
}

/** Planzeit, daneben die tatsächliche, falls sie abweicht. */
export function Time({ m, tz, cancelled, big }: { m?: Moment; tz?: string; cancelled?: boolean; big?: boolean }) {
  const t = useT()
  if (!m) return null
  const l = late(m)
  const state = cancelled ? 'cancelled' : l === undefined ? 'plan' : l >= 1 ? 'late' : l <= -1 ? 'early' : 'ok'
  return (
    <span className={`time is-${state}${big ? ' is-big' : ''}`}>
      <span className="time-plan">{clock(m.plan, tz)}</span>
      {state === 'late' || state === 'early' ? <span className="time-live">{clock(best(m), tz)}</span> : null}
      {state === 'ok' ? <span className="visually-hidden">{t('onTime')}</span> : null}
    </span>
  )
}

export function Delay({ minutes, cancelled, live = true }: { minutes?: number; cancelled?: boolean; live?: boolean }) {
  const t = useT()
  if (cancelled) return <span className="delay is-bad">{t('cancelled')}</span>
  if (!live || minutes === undefined) return <span className="delay is-none">{t('planOnly')}</span>
  if (minutes >= 1) return <span className="delay is-bad">{t('lateBy', { n: minutes })}</span>
  if (minutes <= -1) return <span className="delay is-good">{t('earlyBy', { n: -minutes })}</span>
  return <span className="delay is-good">{t('onTime')}</span>
}

export function Track({ now, plan, sector }: { now?: string; plan?: string; sector?: string }) {
  const t = useT()
  const track = now ?? plan
  if (!track) return <span className="track is-empty" />
  const changed = !!(now && plan && now !== plan)
  return (
    <span className={`track${changed ? ' is-changed' : ''}${track.length > 4 ? ' is-long' : ''}`} title={changed ? t('trackChange', { a: plan!, b: now! }) : undefined}>
      <span className="visually-hidden">{changed ? t('trackChange', { a: plan!, b: now! }) : t('track')} </span>
      {changed ? <s aria-hidden="true">{plan}</s> : null}
      <b aria-hidden={changed || undefined}>{track}</b>
      {sector ? <small><span className="visually-hidden">{t('sector')} </span>{sector}</small> : null}
    </span>
  )
}

const MESSAGE: Record<RequestError['code'], Key> = {
  upstream: 'errUpstream', timeout: 'errTimeout', busy: 'errBusy', not_found: 'errNotFound', offline: 'errOffline', bad_request: 'errNotFound',
}
export function Problem({ error, retry }: { error: RequestError; retry(): void }) {
  const t = useT()
  return (
    <div className="problem" role="alert">
      <Icon name="warn" size={28} />
      <p>{t(MESSAGE[error.code])}</p>
      <div className="row-gap">
        <button type="button" className="button" onClick={retry}>{t('retry')}</button>
        {error.code !== 'not_found' && !settings.get().demo ? (
          <button type="button" className="button is-quiet" onClick={() => settings.set((s) => ({ ...s, demo: true }))}>{t('openDemo')}</button>
        ) : null}
      </div>
    </div>
  )
}
/** Hinweis über alten Daten, wenn das Auffrischen scheitert. */
export function Stale({ q }: { q: Query<unknown> }) {
  const t = useT()
  return q.error && q.at ? <p className="stale" role="status">{t(q.error.code === 'offline' ? 'offline' : MESSAGE[q.error.code])} {t('stale', { t: clock(q.at) })}</p> : null
}

export function Empty({ icon, title, children }: { icon: IconName; title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <Icon name={icon} size={30} />
      <h2>{title}</h2>
      {children}
    </div>
  )
}

export function Skeleton({ rows, kind }: { rows: number; kind: 'cards' | 'board' | 'stops' }) {
  const t = useT()
  return (
    <div className={`skeleton is-${kind}`} role="status">
      <span className="visually-hidden">{t('loading')}</span>
      {Array.from({ length: rows }, (_, i) => <div key={i} className="skeleton-row"><i /><i /><i /></div>)}
    </div>
  )
}

export function BackButton({ fallback }: { fallback?: string }) {
  const t = useT()
  return <span className="back"><IconButton icon="back" label={t('back')} onClick={() => back(fallback)} /></span>
}

export function ShareButton({ title }: { title: string }) {
  const t = useT()
  const [done, setDone] = useState(false)
  const share = async () => {
    const url = location.href
    try {
      if (navigator.share) await navigator.share({ title, url })
      else {
        await navigator.clipboard.writeText(url)
        setDone(true)
        setTimeout(() => setDone(false), 2000)
      }
    } catch { /* abgebrochen */ }
  }
  return (
    <>
      <IconButton icon={done ? 'check' : 'share'} label={t('share')} onClick={share} />
      <span className="visually-hidden" role="status">{done ? t('shared') : ''}</span>
    </>
  )
}

/** Blatt von unten (Handy) oder Fenster in der Mitte (Desktop). */
export function Sheet({ title, onClose, children, footer }: { title: string; onClose(): void; children: ReactNode; footer?: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const t = useT()
  useEffect(() => {
    const d = ref.current!
    const before = document.activeElement as HTMLElement | null
    if (!d.open) d.showModal()
    return () => {
      d.close()
      before?.focus?.({ preventScroll: true })
    }
  }, [])
  return (
    <dialog ref={ref} className="sheet" aria-label={title} onCancel={(e) => { e.preventDefault(); onClose() }} onClick={(e) => { if (e.target === ref.current) onClose() }}>
      <div className="sheet-body">
        <header className="sheet-head">
          <h2>{title}</h2>
          <IconButton icon="close" label={t('close')} onClick={onClose} />
        </header>
        <div className="sheet-scroll">{children}</div>
        {footer ? <footer className="sheet-foot">{footer}</footer> : null}
      </div>
    </dialog>
  )
}

export function Segmented<V extends string>({ value, options, onChange, label }: { value: V; options: [V, string][]; onChange(v: V): void; label: string }) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map(([v, text]) => (
        <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)}>{text}</button>
      ))}
    </div>
  )
}

/** Tickt, damit "jetzt" auf Karten und Zugläufen mitwandert. */
export function useNow(every = 15_000): number {
  const [now, set] = useState(Date.now)
  useEffect(() => {
    const i = setInterval(() => set(Date.now()), every)
    return () => clearInterval(i)
  }, [every])
  return now
}
