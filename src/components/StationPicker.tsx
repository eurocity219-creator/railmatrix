import { useEffect, useRef, useState } from 'react'
import type { Station } from '../../shared/types.ts'
import { request, useApi } from '../lib/api.ts'
import { useT } from '../lib/i18n.ts'
import { recentStations, savedStations } from '../lib/store.ts'
import { Icon, modeIcon } from './icons.tsx'
import { Sheet } from './ui.tsx'

const RAIL = ['highspeed', 'longdistance', 'night', 'regionalfast', 'regional', 'suburban']
export function StationRow({ s, onPick }: { s: Station; onPick(s: Station): void }) {
  const rail = s.kind === 'stop' && (!s.modes || s.modes.some((m) => RAIL.includes(m)))
  return (
    <li>
      <button type="button" className="station-row" onClick={() => onPick(s)}>
        <Icon name={rail ? 'train' : s.kind === 'stop' ? modeIcon(s.modes?.[0]) : 'pin'} />
        <span className="station-row-text">
          <b>{s.name}</b>
          {s.region && s.region !== s.name ? <small>{s.region}</small> : null}
        </span>
        {s.country ? <abbr className="country">{s.country}</abbr> : null}
      </button>
    </li>
  )
}

export function StationPicker({ title, hint, onPick, onClose, stopsOnly }: { title: string; hint: string; onPick(s: Station): void; onClose(): void; stopsOnly?: boolean }) {
  const t = useT()
  const input = useRef<HTMLInputElement>(null)
  const [text, setText] = useState('')
  const [term, setTerm] = useState('')
  const [geo, setGeo] = useState<'idle' | 'busy' | 'fail'>('idle')
  useEffect(() => {
    const i = setTimeout(() => setTerm(text.trim()), 180)
    return () => clearTimeout(i)
  }, [text])
  useEffect(() => input.current?.focus(), [])
  const q = useApi<Station[]>(term.length >= 2 ? 'stations' : null, { q: term, type: stopsOnly ? 'stop' : undefined })
  const favourites = savedStations.get()
  const recent = recentStations.get().filter((r) => !favourites.some((f) => f.id === r.id) && (!stopsOnly || r.kind === 'stop'))

  const locate = () => {
    if (!navigator.geolocation) return setGeo('fail')
    setGeo('busy')
    navigator.geolocation.getCurrentPosition(async ({ coords }) => {
      const at = `${coords.latitude.toFixed(5)},${coords.longitude.toFixed(5)}`
      if (!stopsOnly) return onPick({ id: at, name: t('here'), lat: coords.latitude, lon: coords.longitude, kind: 'address' })
      try {
        const [s] = await request<Station[]>('near', { at })
        if (s) onPick(s)
        else setGeo('fail')
      } catch {
        setGeo('fail')
      }
    }, () => setGeo('fail'), { timeout: 10_000, maximumAge: 60_000 })
  }
  const fresh = text.trim() === term
  const list = term.length >= 2 ? q.data : undefined
  // Enter vor der Antwort: merken und den ersten Treffer nehmen, sobald er zum Text passt
  const [wanted, setWanted] = useState(false)
  useEffect(() => {
    if (wanted && fresh && list) {
      setWanted(false)
      if (list[0]) onPick(list[0])
    }
  }, [wanted, fresh, list, onPick])
  return (
    <Sheet title={title} onClose={onClose}>
      <form className="picker-field" role="search" onSubmit={(e) => { e.preventDefault(); setTerm(text.trim()); setWanted(text.trim().length >= 2) }}>
        <Icon name="search" />
        <input ref={input} value={text} onChange={(e) => { setText(e.target.value); setWanted(false) }} placeholder={hint} aria-label={title} autoComplete="off" autoCorrect="off" autoCapitalize="words" spellCheck={false} enterKeyHint="search" />
        {text ? <button type="button" className="clear" onClick={() => { setText(''); input.current?.focus() }} aria-label={t('clear')}><Icon name="close" size={18} /></button> : null}
      </form>
      {q.error && term.length >= 2 && !list ? <p className="picker-note" role="alert">{t(q.error.code === 'offline' ? 'errOffline' : 'errUpstream')} <button type="button" className="as-link" onClick={q.reload}>{t('retry')}</button></p> : null}
      {term.length < 2 || (q.error && !list) ? (
        <>
          <button type="button" className="station-row is-here" onClick={locate} disabled={geo === 'busy'}>
            <Icon name="here" /><span className="station-row-text"><b>{t(geo === 'busy' ? 'locating' : 'here')}</b>{geo === 'fail' ? <small role="alert">{t('noLocation')}</small> : null}</span>
          </button>
          {favourites.length ? <><h3 className="list-title">{t('saved')}</h3><ul className="station-list">{favourites.map((s) => <StationRow key={s.id} s={s} onPick={onPick} />)}</ul></> : null}
          {recent.length ? <><h3 className="list-title">{t('recent')}</h3><ul className="station-list">{recent.map((s) => <StationRow key={s.id} s={s} onPick={onPick} />)}</ul></> : null}
        </>
      ) : list?.length ? (
        <ul className="station-list" aria-busy={q.loading}>{list.map((s) => <StationRow key={s.id} s={s} onPick={onPick} />)}</ul>
      ) : q.loading || text.trim() !== term ? (
        <p className="picker-note" role="status">{t('loading')}</p>
      ) : (
        <p className="picker-note" role="status">{t('nothingFound')}</p>
      )}
    </Sheet>
  )
}
