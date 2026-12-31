/** Damit niemand in den falschen Zug oder Zugteil steigt */
import type { Alike, Detour, Portion, TripLeg } from '../../shared/types.ts'
import { useApi } from '../lib/api.ts'
import { clock, shortName, span } from '../lib/format.ts'
import { type T, useT } from '../lib/i18n.ts'
import { href } from '../lib/router.ts'
import { Icon } from './icons.tsx'

export const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\(.*?\)|hauptbahnhof|hbf|centraal|central|hl\.? ?n\.?/gi, '').replace(/[^\p{L}\p{N}]+/gu, '').toLowerCase()

/** Umweg: groß und unübersehbar, mit dem schnelleren Zug daneben */
export function DetourNote({ d, t }: { d: Detour; t: T }) {
  const [z, n] = [shortName(d.to), span(d.longer, t)]
  return (
    <div className="caution is-detour" role="note">
      <Icon name="warn" size={26} />
      <div>
        <b>{t('dtTitle')}</b>
        <p>{d.via.length ? t('dtTextVia', { s: d.via.map(shortName).join(', '), z, n }) : t('dtText', { z, n })}</p>
        {d.faster ? <a className="button" href={href('/zug', { id: d.faster.tripId, an: d.to })}>{t('dtFaster', { l: d.faster.name, t: clock(d.faster.at, d.faster.tz) })}{d.faster.track ? `, ${t('wrTrack', { g: d.faster.track })}` : ''}</a> : null}
      </div>
    </div>
  )
}

/** Der Zug und seine Teile: ein Stück gemeinsam, dann getrennt. Der eigene Teil ist gelb. */
export function Portions({ list, mine, name, t }: { list: Portion[]; mine?: string; name: string; t: T }) {
  const split = list.find((p) => p.splitAt)?.splitAt ?? ''
  const own = mine ? list.find((p) => p.tripId === mine) : undefined
  const sorted = own ? [own, ...list.filter((p) => p !== own)] : list
  return (
    <div className="caution is-split" role="note">
      <Icon name="split" size={26} />
      <div>
        <b>{t('ptTitle')}</b>
        <p>{t('ptText', { s: shortName(split) })}</p>
        <div className="parts">
          <span className="parts-joint"><b>{name}</b><small>{shortName(split)}</small></span>
          <ul>
            {sorted.map((p) => (
              <li key={p.tripId} className={p === own ? 'is-mine' : ''}>
                <a href={href('/zug', { id: p.tripId })}><b>{t('ptTo', { s: shortName(p.to) })}</b><small>{[p.line !== name ? p.line : '', p.title, p.via.length ? t('wrVia', { s: p.via.slice(0, 2).map(shortName).join(', ') }) : ''].filter(Boolean).join(', ')}</small></a>
                {p === own ? <em>{t('ptYours')}</em> : null}
              </li>
            ))}
          </ul>
        </div>
        <p className="caution-tip">{t('ptCheck')}</p>
      </div>
    </div>
  )
}

/** Fragt nach, was an diesem Bahnhof zu verwechseln ist */
export function AlikeNote({ leg, ab, an, quiet }: { leg: TripLeg; ab?: string; an?: string; /** Nur Umweg und Zugteile, keine Liste */ quiet?: boolean }) {
  const t = useT()
  const a = leg.calls.find((c) => c.name === ab) ?? leg.calls[0]
  const z = leg.calls.findLast((c) => c.name === an) ?? leg.calls.at(-1)!
  const dep = a?.dep?.plan
  const rail = !/^(bus|coach|tram|subway|ferry|suburban|cable|walk)$/.test(leg.line.mode)
  const open = rail && dep && a !== z && Date.parse(dep) > Date.now() - 60 * 60_000 && Date.parse(dep) < Date.now() + 60 * 86_400_000 && !leg.cancelled
  const q = useApi<Alike>(open ? 'alike' : null, open ? { id: leg.tripId, at: `${a.lat.toFixed(5)},${a.lon.toFixed(5)}`, dep, to: z.name, number: leg.line.number, name: leg.line.name } : {}, 120_000)
  const x = q.data
  if (!x) return null
  return (
    <>
      {x.detour ? <DetourNote d={x.detour} t={t} /> : null}
      {x.portions && x.portions.length > 1 ? <Portions list={x.portions} mine={leg.tripId} name={leg.line.name} t={t} /> : null}
      {!quiet && x.wrong.length ? (
        <div className="caution is-wrong" role="note">
          <Icon name="warn" size={26} />
          <div>
            <b>{t('wrTitle')}</b>
            <ul>
              {x.wrong.slice(0, 3).map((w) => {
                const s = { l: w.name, t: clock(w.at, w.tz), z: shortName(z.name), n: span(w.longer ?? 0, t) }
                return <li key={w.tripId}><a href={href('/zug', { id: w.tripId, ab: a.name })}><b>{t(w.kind === 'slow' ? 'wrSlow' : w.kind === 'skips' ? 'wrSkips' : 'wrBefore', s)}</b><small>{[t('ptTo', { s: shortName(w.direction) }), w.via.length ? t('wrVia', { s: w.via.slice(0, 3).map(shortName).join(', ') }) : '', w.track ? t('wrTrack', { g: w.track }) : ''].filter(Boolean).join(', ')}</small></a></li>
              })}
            </ul>
          </div>
        </div>
      ) : null}
    </>
  )
}
