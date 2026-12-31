import { useEffect, useState, useSyncExternalStore } from 'react'
import type { TripLeg } from '../../shared/types.ts'
import { best } from '../lib/format.ts'
import { type Key, useT } from '../lib/i18n.ts'
import { android, type PushProblem, pushProblem, tidy, unwatch, watch, watching } from '../lib/push.ts'
import { settings } from '../lib/store.ts'
import { tap } from '../lib/touch.ts'
import { Icon } from './icons.tsx'
import { Sheet } from './ui.tsx'

const SAY: Record<Exclude<PushProblem, 'install'>, Key> = { denied: 'ntDenied', no: 'ntNo', over: 'ntOver', fail: 'ntFail' }

export interface Target { leg: Pick<TripLeg, 'tripId' | 'line' | 'calls'>; ab: string; an: string; url: string }
/** Glocke für eine Fahrt. Bei mehreren Zügen gilt sie für alle, die noch kommen. */
export function Bell({ list, wide }: { list: Target[]; wide?: boolean }) {
  const t = useT()
  const all = useSyncExternalStore(watching.subscribe, watching.get)
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [issue, setIssue] = useState<PushProblem>()
  useEffect(tidy, [])
  const mine = all.filter((w) => list.some((x) => x.leg.tripId === w.tripId && x.ab === w.ab))
  const on = mine.length > 0
  const steady = mine.some((w) => w.steady)
  if (settings.get().demo || !list.length) return null
  const start = async (still = false) => {
    setBusy(true)
    setIssue(undefined)
    let bad: PushProblem | undefined
    for (const x of list) {
      const end = x.leg.calls.findLast((c) => c.name === x.an) ?? x.leg.calls.at(-1)!
      const r = await watch({ tripId: x.leg.tripId, ab: x.ab, an: x.an, name: x.leg.line.name, url: x.url, until: best((end.arr ?? end.dep)!), steady: still || undefined })
      if (r && !(r === 'over' && list.length > 1)) { bad = r; break }
    }
    setBusy(false)
    setIssue(bad)
    if (!bad) tap(true)
    return !bad
  }
  const press = async () => {
    if (on || pushProblem()) { setIssue(on ? undefined : pushProblem()); return setOpen(true) }
    await start()
    setOpen(true)
  }
  return (
    <>
      <button type="button" className={wide ? `button bell-button${on ? ' is-on' : ''}` : 'icon-button'} aria-pressed={on} aria-label={wide ? undefined : t(on ? 'ntActive' : 'ntOn')} title={t(on ? 'ntActive' : 'ntOn')} disabled={busy} onClick={press}>
        <Icon name="bell" fill={on} size={wide ? 20 : 22} />{wide ? t(on ? 'ntActive' : 'ntOn') : null}
      </button>
      {open ? (
        <Sheet title={t(issue === 'install' ? 'ntInstall' : on ? 'ntActive' : 'ntOn')} onClose={() => setOpen(false)} footer={on
          ? <button type="button" className="button" onClick={() => { for (const w of mine) void unwatch(w.id); setOpen(false) }}>{t('ntOff')}</button>
          : issue === 'install' || issue === 'no' ? undefined : <button type="button" className="button is-main" disabled={busy} onClick={() => start()}>{t('ntOn')}</button>}>
          {issue === 'install' ? <ol className="howto"><li>{t('ntInstall1')} <Icon name="share" size={20} /></li><li>{t('ntInstall2')} <Icon name="plus" size={20} /></li><li>{t('ntInstall3')} <Icon name="bell" size={20} /></li></ol>
            : issue ? <p role="alert" className="is-bad">{t(SAY[issue])}</p> : null}
          <p>{t('ntText')}</p>
          {on && android() ? <label className="toggle"><span>{t('ntSteady')}<small>{t('ntSteadyText')}</small></span><input type="checkbox" role="switch" checked={steady} disabled={busy} onChange={(e) => void start(e.target.checked)} /></label> : null}
        </Sheet>
      ) : null}
    </>
  )
}
