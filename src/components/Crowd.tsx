/** Wo ist noch Platz? Erst was die Bahn sagt, dann was Reisende melden. */
import { useState } from 'react'
import type { Crowd, Insight, TripLeg } from '../../shared/types.ts'
import { liveView } from '../../shared/live.ts'
import { useApi } from '../lib/api.ts'
import { shortName } from '../lib/format.ts'
import { useT } from '../lib/i18n.ts'
import { settings } from '../lib/store.ts'
import { tap } from '../lib/touch.ts'
import { Icon } from './icons.tsx'
import { SOURCE_NAME } from '../lib/sources.ts'
import { Segmented, Sheet } from './ui.tsx'

/** Drei Köpfe: gefüllt heißt voll */
export function Fill({ level, label }: { level: number; label: string }) {
  return <span className={`fill is-${level}`} role="img" aria-label={label}>{[1, 2, 3].map((i) => <i key={i} className={i <= level ? 'is-on' : ''} />)}</span>
}
export function CrowdBox({ leg, x, ab }: { leg: TripLeg; x?: Insight; ab?: string }) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const [mine, setMine] = useState<Crowd>()
  const demo = settings.get().demo
  const q = useApi<Crowd>(demo ? null : 'crowd', { id: leg.tripId }, 60_000)
  const c = mine ?? q.data
  const rail = !/^(bus|coach|tram|subway|walk)$/.test(leg.line.mode)
  if (!rail) return null
  const say = (n: number) => t(n >= 3 ? 'cw3' : n === 2 ? 'cw2' : 'cw1')
  const here = leg.calls.find((s) => s.name === ab) ?? leg.calls.find((s) => s.load)
  const official = here?.load
  const src = x?.sources.find((s) => s.state === 'ok' && ['ch', 'db', 'be', 'fi'].includes(s.id))?.id
  const free = c?.coaches.filter((k) => k.level).sort((a, b) => a.level! - b.level!)
  const emptier = free && free.length > 1 && free[0].level! < free.at(-1)!.level! ? free.filter((k) => k.level === free[0].level) : undefined
  const phase = liveView(leg, Date.now()).phase
  const canReport = !demo && !leg.cancelled && (phase === 'board' || phase === 'ride' || phase === 'halt')
  return (
    <section className="block is-crowd">
      <h2>{t('cwTitle')}</h2>
      {official ? (
        <ul className="crowd-list">
          {official.first ? <li><span>{t('class1')}</span><Fill level={official.first} label={say(official.first)} /><b>{say(official.first)}</b></li> : null}
          {official.second ? <li><span>{t('class2')}</span><Fill level={official.second} label={say(official.second)} /><b>{say(official.second)}</b></li> : null}
          <li className="crowd-src"><small>{shortName(here.name)}{src ? `. ${t('cwRail', { s: SOURCE_NAME[src] })}` : ''}</small></li>
        </ul>
      ) : null}
      {c?.count ? <>
        {c.level ? <p className="crowd-now"><Fill level={c.level} label={say(c.level)} /><b>{say(c.level)}</b><small>{c.count === 1 ? t('cwCount1') : t('cwCount', { n: c.count })}</small></p> : null}
        {emptier ? <p><b>{t('cwBest', { s: emptier.map((k) => k.coach).join(', ') })}</b></p> : null}
        {c.coaches.length ? <ul className="crowd-list">{c.coaches.map((k) => <li key={k.coach}><span>{t('wagon', { n: k.coach })}{k.sector ? <small>{t('sector')} {k.sector}</small> : null}{k.to ? <small>{t('ptTo', { s: k.to })}</small> : null}</span>{k.level ? <><Fill level={k.level} label={say(k.level)} /><b>{say(k.level)}</b></> : null}</li>)}</ul> : null}
      </> : official ? null : <p className="block-sub">{t('cwNone')} {t('cwTip')}</p>}
      {mine ? <p role="status" className="is-good"><b>{t('cwThanks')}</b></p> : canReport ? <button type="button" className="button" onClick={() => setOpen(true)}><Icon name="people" size={20} />{t('cwAsk')}</button> : null}
      {open ? <Report leg={leg} onClose={() => setOpen(false)} onDone={(r) => { setMine(r); setOpen(false); tap(true) }} /> : null}
    </section>
  )
}
function Report({ leg, onClose, onDone }: { leg: TripLeg; onClose(): void; onDone(c: Crowd): void }) {
  const t = useT()
  const [level, setLevel] = useState<'1' | '2' | '3' | ''>('')
  const [coach, setCoach] = useState('')
  const [sector, setSector] = useState('')
  const [to, setTo] = useState('')
  const [state, setState] = useState<'busy' | 'bad'>()
  const send = async () => {
    setState('busy')
    try {
      const r = await fetch('/api/crowd', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ trip: leg.tripId, level: level ? +level : undefined, coach: coach || undefined, sector: sector || undefined, to: to || undefined }) })
      if (!r.ok) throw new Error()
      onDone(await r.json())
    } catch { setState('bad') }
  }
  const ends = [...new Set(leg.calls.slice(-6).map((c) => shortName(c.name)))].reverse()
  return (
    <Sheet title={t('cwAsk')} onClose={onClose} footer={<button type="button" className="button is-main" disabled={state === 'busy' || !(level || (coach && (sector || to)))} onClick={send}>{t('cwSend')}</button>}>
      <Segmented label={t('cwAsk')} value={level} options={[['1', t('cw1')], ['2', t('cw2')], ['3', t('cw3')]]} onChange={(v) => setLevel(v as '1' | '2' | '3')} />
      <label className="pick"><span>{t('cwCar')}</span><input inputMode="numeric" pattern="[0-9]*" maxLength={4} value={coach} onChange={(e) => setCoach(e.target.value.replace(/\D/g, ''))} /></label>
      <label className="pick"><span>{t('cwSector')}</span><select value={sector} onChange={(e) => setSector(e.target.value)}><option value="">–</option>{[...'ABCDEFGH'].map((s) => <option key={s}>{s}</option>)}</select></label>
      <label className="pick"><span>{t('cwTo')}</span><select value={to} onChange={(e) => setTo(e.target.value)}><option value="">–</option>{ends.map((s) => <option key={s}>{s}</option>)}</select></label>
      {state === 'bad' ? <p role="alert" className="is-bad">{t('ntFail')}</p> : null}
    </Sheet>
  )
}
