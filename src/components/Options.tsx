import type { Station } from '../../shared/types.ts'
import { type Key, useT } from '../lib/i18n.ts'
import { NO_OPTIONS, type Options } from '../lib/store.ts'
import { Icon } from './icons.tsx'
import { Segmented, Sheet } from './ui.tsx'

const GROUPS: Key[] = ['fast', 'long', 'regional', 'suburban', 'local', 'ferry', 'coach']
const USUAL = GROUPS.filter((g) => g !== 'coach') as string[]
export const countOptions = (o: Options) => (o.modes.length ? 1 : 0) + (o.max !== undefined ? 1 : 0) + (o.buffer ? 1 : 0) + +o.wheelchair + +o.bike + +o.nores

function Toggle({ on, text, onChange }: { on: boolean; text: string; onChange(v: boolean): void }) {
  return (
    <label className="toggle">
      <span>{text}</span>
      <input type="checkbox" role="switch" checked={on} onChange={(e) => onChange(e.target.checked)} />
    </label>
  )
}

export function OptionsSheet({ value: o, via, onVia, onClearVia, onChange, onClose }: { value: Options; via?: Station; onVia?(): void; onClearVia?(): void; onChange(o: Options): void; onClose(): void }) {
  const t = useT()
  const active = o.modes.length ? o.modes : USUAL
  const flip = (g: string) => {
    const next = active.includes(g) ? active.filter((x) => x !== g) : [...active, g]
    // Ganz ohne Verkehrsmittel gibt es keine Verbindung, das letzte bleibt an
    if (!next.length) return
    onChange({ ...o, modes: !next.length || (next.length === USUAL.length && USUAL.every((g) => next.includes(g))) ? [] : next })
  }
  return (
    <Sheet title={t('options')} onClose={onClose} footer={
      <>
        <button type="button" className="button is-quiet" onClick={() => { onChange(NO_OPTIONS); onClearVia?.() }}>{t('reset')}</button>
        <button type="button" className="button is-main" onClick={onClose}>{t('apply')}</button>
      </>
    }>
      {onVia ? (
        <button type="button" className="station-row" onClick={onVia}>
          <Icon name="pin" /><span className="station-row-text"><b>{via?.name ?? t('viaHint')}</b>{via ? <small>{t('via')}</small> : null}</span><Icon name="next" size={18} />
        </button>
      ) : null}
      <fieldset className="modes">
        <legend>{t('modes')}</legend>
        {GROUPS.map((g) => (
          <label key={g} className="check"><input type="checkbox" checked={active.includes(g)} onChange={() => flip(g)} /><span>{t(g)}</span></label>
        ))}
      </fieldset>
      <div className="option"><h3>{t('maxChanges')}</h3>
        <Segmented label={t('maxChanges')} value={o.max === undefined ? 'any' : String(o.max)} options={[['any', t('any')], ['0', t('direct')], ['1', '1'], ['2', '2'], ['3', '3']]} onChange={(v) => onChange({ ...o, max: v === 'any' ? undefined : Number(v) })} />
      </div>
      <div className="option"><h3>{t('buffer')}</h3>
        <Segmented label={t('buffer')} value={String(o.buffer)} options={[['0', t('none')], ['5', '5 min'], ['10', '10 min'], ['20', '20 min']]} onChange={(v) => onChange({ ...o, buffer: Number(v) })} />
      </div>
      <Toggle on={o.wheelchair} text={t('wheelchair')} onChange={(wheelchair) => onChange({ ...o, wheelchair })} />
      <Toggle on={o.bike} text={t('bike')} onChange={(bike) => onChange({ ...o, bike })} />
      <Toggle on={o.nores} text={t('noReservation')} onChange={(nores) => onChange({ ...o, nores })} />
    </Sheet>
  )
}
