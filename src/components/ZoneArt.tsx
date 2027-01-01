/** Gezeichneter Blick in die Ruhezone oder den Familienbereich. Steht dort, wo es kein freies Foto gibt, und sagt das auch dazu. */
import { useT } from '../lib/i18n.ts'

const SIGN = {
  quiet: 'M-9-3.500v7h5L2.500 9V-9L-4-3.500ZM7.500-4.500l8 9M15.500-4.500l-8 9',
  family: 'M-6-11a3.300 3.300 0 1 0 0 6.600 3.300 3.300 0 0 0 0-6.600ZM-12 11V3a6 6 0 0 1 12 0v8M7-3a2.700 2.700 0 1 0 0 5.400A2.700 2.700 0 0 0 7-3ZM3 11a4 4 0 0 1 8 0',
}
const Seat = ({ x, flip }: { x: number; flip?: boolean }) => (
  <g transform={`translate(${x} 0)${flip ? ' scale(-1 1)' : ''}`}>
    <path className="za-seat" d="M0 196V128c0-10 5-16 14-16s15 6 16 15l5 47h38c8 0 12 4 12 11v11Z" />
    <path className="za-head" d="M3 134c0-13 4-19 12-19s13 6 14 15l.500 6H3Z" />
    <path className="za-arm" d="M30 158h42v7H31Z" />
    <path className="za-leg" d="M12 196h8v18h-8zM66 196h8v18h-8z" />
  </g>
)
export function ZoneArt({ kind }: { kind: 'quiet' | 'family' }) {
  const t = useT()
  return (
    <figure className={`zone-art is-${kind}`}>
      <svg viewBox="0 0 360 214" role="img" aria-label={t(kind === 'quiet' ? 'oQuiet' : 'oFamily')}>
        <path className="za-wall" d="M0 0h360v214H0z" />
        <path className="za-rack" d="M0 14h360v9H0z" />
        <rect className="za-glass" x="62" y="38" width="236" height="100" rx="13" />
        <clipPath id="za-view"><rect x="62" y="38" width="236" height="100" rx="13" /></clipPath>
        <g clipPath="url(#za-view)">
          <circle className="za-sun" cx="246" cy="66" r="13" />
          <path className="za-far" d="M62 118 104 78 130 100 170 62 214 104 246 84 298 116V138H62Z" />
          <path className="za-near" d="M62 128C112 106 168 126 214 120S276 112 298 118V138H62Z" />
        </g>
        <path className="za-table" d="M150 158h60v6h-60zM177 164h6v50h-6z" />
        {kind === 'quiet'
          ? <path className="za-book" d="M165 157c4-4 10-4 15-1 5-3 11-3 15 1v-12c-4-4-10-4-15-1-5-3-11-3-15 1Z" />
          : <><path className="za-toy" d="M158 150h20v8h-20zM180 145h15v13h-15z" /><circle className="za-wheel" cx="163" cy="158" r="2.600" /><circle className="za-wheel" cx="173" cy="158" r="2.600" /><circle className="za-wheel" cx="187" cy="158" r="2.600" /></>}
        <Seat x={44} /><Seat x={316} flip />
        <path className="za-floor" d="M0 210h360v4H0z" />
        <g transform="translate(180 32)">
          <rect className="za-plate" x="-25" y="-19" width="50" height="38" rx="8" />
          <path className="za-sign" d={SIGN[kind]} />
        </g>
      </svg>
      <figcaption>{t('znDrawn')}</figcaption>
    </figure>
  )
}
