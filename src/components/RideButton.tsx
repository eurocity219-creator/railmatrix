import { useState, useSyncExternalStore } from 'react'
import type { Journey, TripLeg } from '../../shared/types.ts'
import { best, clock, shortName } from '../lib/format.ts'
import { useT } from '../lib/i18n.ts'
import { drop, keep, rideKey, rides } from '../lib/ride.ts'
import { settings } from '../lib/store.ts'
import { tap } from '../lib/touch.ts'
import { Icon } from './icons.tsx'
import { Sheet } from './ui.tsx'

const trips = (j: Journey) => j.legs.filter((l): l is TripLeg => l.type === 'trip' && !l.cancelled)
export const isRidden = (j: Journey, list = rides.get()) => trips(j).length > 0 && trips(j).every((l) => list.some((r) => !r.gone && r.id === rideKey(l, l.calls[0], l.calls.at(-1)!)))
export async function addJourney(j: Journey) {
  const { rideOf } = await import('../lib/measure.ts')
  keep(trips(j).map((l) => rideOf(l, 0, l.calls.length - 1, settings.get().demo)))
  tap(true)
}

/** Trägt die ganze Reise ein oder nimmt sie wieder heraus. */
export function RideJourney({ j }: { j: Journey }) {
  const t = useT()
  const list = useSyncExternalStore(rides.subscribe, rides.get)
  const on = isRidden(j, list)
  if (!trips(j).length || Date.parse(best(j.dep)) > Date.now() + 30 * 60_000) return null
  return <button type="button" className={`button ride-button${on ? ' is-on' : ''}`} aria-pressed={on} onClick={() => (on ? trips(j).forEach((l) => drop(rideKey(l, l.calls[0], l.calls.at(-1)!))) : void addJourney(j))}><Icon name={on ? 'check' : 'plus'} size={20} />{t(on ? 'rideAdded' : 'rideWhole')}</button>
}

/** Für einen einzelnen Zug: Ein- und Ausstieg wählen. */
export function RideTrain({ leg, from, to }: { leg: TripLeg; from?: string; to?: string }) {
  const t = useT()
  const list = useSyncExternalStore(rides.subscribe, rides.get)
  const [open, setOpen] = useState(false)
  const calls = leg.calls.filter((c) => !c.cancelled)
  const [a, setA] = useState(() => Math.max(0, calls.findIndex((c) => c.name === from)))
  const [b, setB] = useState(() => { const i = calls.findLastIndex((c) => c.name === to); return i > 0 ? i : calls.length - 1 })
  const start = calls[0]?.dep
  if (leg.cancelled || calls.length < 2 || !start || Date.parse(best(start)) > Date.now() + 30 * 60_000) return null
  const mine = list.find((r) => !r.gone && r.tripId === leg.tripId)
  const label = (i: number) => `${shortName(calls[i].name)}, ${clock(best((calls[i].dep ?? calls[i].arr)!), calls[i].tz)}`
  const save = async () => {
    const { rideOf } = await import('../lib/measure.ts')
    keep([rideOf({ ...leg, calls }, a, b, settings.get().demo)])
    tap(true)
    setOpen(false)
  }
  return (
    <>
      <button type="button" className={`button ride-button${mine ? ' is-on' : ''}`} aria-pressed={!!mine} onClick={() => (mine ? drop(mine.id) : setOpen(true))}><Icon name={mine ? 'check' : 'plus'} size={20} />{t(mine ? 'rideAdded' : 'addRide')}</button>
      {open ? (
        <Sheet title={leg.line.name} onClose={() => setOpen(false)} footer={<button type="button" className="button is-main" onClick={save}>{t('rideYes')}</button>}>
          <label className="pick"><span>{t('rideFrom')}</span><select value={a} onChange={(e) => { const v = +e.target.value; setA(v); if (b <= v) setB(v + 1) }}>{calls.slice(0, -1).map((_, i) => <option key={i} value={i}>{label(i)}</option>)}</select></label>
          <label className="pick"><span>{t('rideTo')}</span><select value={b} onChange={(e) => setB(+e.target.value)}>{calls.map((_, i) => (i > a ? <option key={i} value={i}>{label(i)}</option> : null))}</select></label>
        </Sheet>
      ) : null}
    </>
  )
}
