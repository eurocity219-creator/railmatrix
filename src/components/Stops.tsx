/** Zuglauf als senkrechte Linie. Rechts daneben die Verspätungslinie: je weiter rechts, desto später. */
import type { Call, Mode, Moment } from '../../shared/types.ts'
import { best, clock, late } from '../lib/format.ts'
import { useT } from '../lib/i18n.ts'
import { href } from '../lib/router.ts'
import { Track, useNow } from './ui.tsx'

function Clock({ m, tz, cancelled }: { m?: Moment; tz?: string; cancelled?: boolean }) {
  const t = useT()
  if (!m) return null
  const l = late(m)
  const basis = t(m.basis === 'observed' ? 'basisObserved' : m.basis === 'predicted' ? 'basisPredicted' : m.basis === 'propagated' ? 'basisPropagated' : 'basisPlan')
  return (
    <span className={`stop-clock${cancelled ? ' is-cancelled' : ''}`}>
      <span className="plan">{clock(m.plan, tz)}</span>
      {l !== undefined && !cancelled ? <span className={`live is-${m.basis} ${l >= 1 ? 'is-late' : 'is-ok'}`} title={basis}>{clock(best(m), tz)}<span className="visually-hidden"> {basis}</span></span> : null}
    </span>
  )
}

const when = (c: Call) => Date.parse(best((c.dep ?? c.arr)!))
export function Stops({ calls, mode, from, to, live, gone, inner }: { calls: Call[]; mode: Mode; from?: string; to?: string; live: boolean; /** Der ganze Zug fällt aus */ gone?: boolean; /** Nur die Zwischenhalte eines Abschnitts */ inner?: boolean }) {
  const t = useT()
  const now = useNow()
  const delays = calls.map((c) => late(c.arr) ?? late(c.dep) ?? (c.cancelled ? undefined : 0))
  const top = Math.max(5, ...delays.map((d) => d ?? 0))
  const x = (i: number) => 6 + (Math.max(0, delays[i] ?? delays[i - 1] ?? 0) / top) * 88
  const showTrace = live && !inner && !gone && delays.some((d) => (d ?? 0) >= 2)
  const a = from ? calls.findIndex((c) => c.name === from) : -1
  const b = to ? calls.findLastIndex((c) => c.name === to) : -1
  return (
    <ol className={`stops mode-line-${mode}${showTrace ? ' has-trace' : ''}${inner ? ' is-inner' : ''}`}>
      {showTrace ? <li className="stops-head" aria-hidden="true">{t('delayHead')}</li> : null}
      {calls.map((c, i) => {
        const next = calls[i + 1]
        const past = when(c) < now
        const arrTime = c.arr ? Date.parse(best(c.arr)) : undefined
        const here = !gone && !c.cancelled && arrTime !== undefined && arrTime <= now && c.dep && Date.parse(best(c.dep)) > now
        const run = !gone && !c.cancelled && !c.depCancelled && past && next && next.arr && Date.parse(best(next.arr)) > now
        const part = run ? Math.min(0.8, Math.max(0.1, (now - when(c)) / (Date.parse(best(next.arr!)) - when(c)))) : 0
        const dwell = c.arr && c.dep ? (Date.parse(c.dep.plan) - Date.parse(c.arr.plan)) / 60_000 : 0
        // Wo man aussteigt, zählt die Ankunft, auch bei einer Minute Halt
        const both = c.arr && c.dep && (dwell >= 2 || (i === b && dwell >= 1) || c.arrCancelled || c.depCancelled || Math.abs((late(c.dep) ?? 0) - (late(c.arr) ?? 0)) >= 2)
        const outside = (a >= 0 && i < a) || (b >= 0 && i > b)
        const mine = i === a || i === b
        const load = c.load?.second ?? c.load?.first
        return (
          <li key={`${c.id}-${i}`} className={`stop${past ? ' is-past' : ''}${c.cancelled ? ' is-cancelled' : ''}${outside ? ' is-outside' : ''}${mine ? ' is-mine' : ''}${i === 0 ? ' is-first' : ''}${!next ? ' is-last' : ''}${here ? ' is-here' : ''}${run ? ' is-running' : ''}`}>
            <span className="stop-times">
              {both ? <Clock m={c.arr} tz={c.tz} cancelled={c.cancelled || c.arrCancelled} /> : null}
              <Clock m={both || !c.arr ? c.dep : c.dep ?? c.arr} tz={c.tz} cancelled={c.cancelled || (c.dep ? c.depCancelled : c.arrCancelled)} />
            </span>
            <span className="stop-line" aria-hidden="true">
              <i className="dot" />
              {run ? <i className="train-dot" style={{ top: `calc(14px + ${part * 100}%)` }} /> : null}
            </span>
            <span className="stop-text">
              <a href={href('/bahnhof', { id: c.id, name: c.name, ort: `${c.lat.toFixed(4)},${c.lon.toFixed(4)}` })}>{c.name}</a>
              {c.cancelled && !gone ? <small className="is-bad">{t('skip')}</small> : null}
              {c.depCancelled ? <small className="is-bad">{t('endsHere')}</small> : null}
              {c.arrCancelled ? <small className="is-bad">{t('startsHere')}</small> : null}
              {c.extra ? <small>{t('extraStop')}</small> : null}
              {!c.cancelled && c.noBoard && c.arr && next ? <small>{t('noBoarding')}</small> : null}
              {!c.cancelled && c.noAlight && c.dep && i > 0 ? <small>{t('noAlighting')}</small> : null}
              {load ? <small className={`load is-${load}`}>{t(load === 1 ? 'load1' : load === 2 ? 'load2' : 'load3')}</small> : null}
            </span>
            <span className="stop-track"><Track now={c.track} plan={c.planTrack} sector={c.sector} /></span>
            {showTrace ? (
              <span className="stop-trace" aria-hidden="true">
                <svg viewBox="0 0 100 100" preserveAspectRatio="none">
                  <path className="fill" d={`M6 0 L${i ? (x(i - 1) + x(i)) / 2 : 6} 0 L${x(i)} ${i ? 50 : 0} ${next ? `L${(x(i) + x(i + 1)) / 2} 100` : `L${x(i)} 50 L6 50`} ${next ? 'L6 100' : ''} Z`} />
                  <path className="base" d="M6 0 V100" />
                  {x(i) > 6 || (i && x(i - 1) > 6) || (next && x(i + 1) > 6) ? <path className={`curve${c.arr?.basis === 'observed' || c.dep?.basis === 'observed' ? '' : ' is-forecast'}`} d={`M${i ? `${(x(i - 1) + x(i)) / 2} 0 L` : ''}${x(i)} ${i ? 50 : 14} ${next ? `L${(x(i) + x(i + 1)) / 2} 100` : ''}`} /> : null}
                </svg>
                {delays[i] !== undefined && delays[i]! >= 1 && (i === 0 || delays[i] !== delays[i - 1]) ? <em style={x(i) > 50 ? { right: `calc(${100 - x(i)}% + 5px)` } : { left: `calc(${x(i)}% + 5px)` }}>+{delays[i]}</em> : null}
              </span>
            ) : null}
          </li>
        )
      })}
    </ol>
  )
}
