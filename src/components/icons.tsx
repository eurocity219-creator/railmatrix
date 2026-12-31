import type { Mode } from '../../shared/types.ts'

const P: Record<string, string> = {
  search: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13ZM15.3 15.3 20.5 20.5',
  board: 'M4 5h16v11H4zM8 20h8M12 16v4M7.5 9h5M7.5 12.2h3.2M15.5 9h1.2M15.5 12.2h1.2',
  map: 'M9 4.5 3.5 6.8v12.7L9 17.2l6 2.3 5.5-2.3V4.5L15 6.8 9 4.5ZM9 4.5v12.7M15 6.8v12.7',
  save: 'M6.5 4h11v16.2L12 15.8l-5.5 4.4z',
  swap: 'M8 4.5v14M4.5 15 8 18.5 11.5 15M16 19.5v-14M12.5 9 16 5.5 19.5 9',
  back: 'M14.5 5 7.5 12l7 7',
  close: 'M6 6l12 12M18 6 6 18',
  share: 'M12 14.5V3.8M8 7.4l4-3.9 4 3.9M6.5 11H5v9.2h14V11h-1.5',
  here: 'M12 7.8a4.2 4.2 0 1 0 0 8.4 4.2 4.2 0 0 0 0-8.4ZM12 2.8v5M12 16.2v5M2.8 12h5M16.2 12h5',
  options: 'M4 7.5h9M17.5 7.5H20M4 16.5h2.5M11 16.5h9M15.2 5.2a2.3 2.3 0 1 0 0 4.6 2.3 2.3 0 0 0 0-4.6ZM8.8 14.2a2.3 2.3 0 1 0 0 4.6 2.3 2.3 0 0 0 0-4.6Z',
  down: 'M5.5 9l6.5 6.5L18.5 9', up: 'M5.5 15 12 8.5l6.5 6.5', next: 'M9 5l7 7-7 7',
  train: 'M7 3.8h10a2 2 0 0 1 2 2v9.4a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5.8a2 2 0 0 1 2-2ZM5 11h14M8.5 14.2h.01M15.5 14.2h.01M8.2 17.2 6 20.8M15.8 17.2l2.2 3.6',
  walk: 'M13 4.2h.01M9.5 20.5l2.2-5.6 2.6 2.4.7 3.2M8 12l1.6-3.8 3-.9 1.6 3.3 2.8 1.1M11.9 7.6l-.9 6.4',
  bus: 'M6 4h12v12.5H6zM6 11h12M8.5 14h.01M15.5 14h.01M8 16.5v2.7M16 16.5v2.7',
  ferry: 'M4 13.5h16l-2.2 5H6.2zM7 13.5V9h10v4.5M10.5 9V5h3v4',
  bike: 'M6.5 12a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM17.5 12a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM6.5 16l3.5-7h5l2.5 7M10 9l3.5 7M14 6h2.2',
  wheelchair: 'M10.5 4.2h.01M10.5 7.5v6h5l2.5 5M10.5 10.2h4M8.3 11.3a5 5 0 1 0 6.3 6.6',
  warn: 'M12 4 2.8 19.8h18.4zM12 10v4.6M12 17.2h.01',
  info: 'M12 3.8a8.2 8.2 0 1 0 0 16.4 8.2 8.2 0 0 0 0-16.4ZM12 11v5M12 8h.01',
  plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', reload: 'M19.5 12a7.5 7.5 0 1 1-2.2-5.3M19.8 3.8v4h-4', check: 'M5 12.5l4.5 4.5L19 7.5',
  gear: 'M12 8.9a3.1 3.1 0 1 0 0 6.2 3.1 3.1 0 0 0 0-6.2ZM10.4 3.6h3.2l.5 2.5 1.7 1 2.4-.9 1.6 2.8-1.9 1.6v2l1.9 1.6-1.6 2.8-2.4-.9-1.7 1-.5 2.5h-3.2l-.5-2.5-1.7-1-2.4.9-1.6-2.8 1.9-1.6v-2L4.2 9l1.6-2.8 2.4.9 1.7-1z', turn: 'M4.5 16.5h10a4.5 4.5 0 0 0 0-9H8M11.2 4.2 7.8 7.5l3.4 3.3', clock: 'M12 3.8a8.2 8.2 0 1 0 0 16.4 8.2 8.2 0 0 0 0-16.4ZM12 7.5V12l3 2', pin: 'M12 3.5a6 6 0 0 0-6 6c0 4.4 6 11 6 11s6-6.6 6-11a6 6 0 0 0-6-6ZM12 7.4a2.1 2.1 0 1 0 0 4.2 2.1 2.1 0 0 0 0-4.2Z',
  food: 'M7 4v6.5a2 2 0 0 0 4 0V4M9 12.5V20M16.5 4c-2 1.6-2.5 4-2.5 7h2.5v9',
  out: 'M13 5h6v6M19 5l-8.5 8.5M16.5 13.5V19H5V7.5h5.5',
  layers: 'M12 4 3.5 8.7 12 13.4l8.5-4.7zM4 12.6l8 4.4 8-4.4M4 16.3l8 4.4 8-4.4',
  globe: 'M12 3.8a8.2 8.2 0 1 0 0 16.4 8.2 8.2 0 0 0 0-16.4ZM3.8 12h16.4M12 3.8c-5 5-5 11.4 0 16.4 5-5 5-11.4 0-16.4Z',
  full: 'M4.5 9V4.5H9M15 4.5h4.5V9M19.5 15v4.5H15M9 19.5H4.5V15',
  user: 'M12 4.2a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM4.5 20c.6-3.8 3.6-5.8 7.5-5.8s6.9 2 7.5 5.8',
  mount: 'M3 19 9.5 7l4 6.5 2-3L21 19z',
  compass: 'M12 3.800a8.2 8.2 0 1 0 0 16.4 8.2 8.2 0 0 0 0-16.400ZM15.2 8.800l-2 4.4-4.4 2 2-4.400z',
  tunnel: 'M4.5 20v-7.500a7.5 7.5 0 0 1 15 0V20M8.5 20v-7a3.5 3.5 0 0 1 7 0v7M12 20v-3',
  bridge: 'M3 9h18M5.5 9v10M18.5 9v10M8.5 19a3.5 3.5 0 0 1 7 0M12 9v6.5',
  eye: 'M12 6.500C6.5 6.5 3 12 3 12s3.5 5.5 9 5.5 9-5.5 9-5.5-3.5-5.5-9-5.500ZM12 9.500a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Z',
  bell: 'M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 2h-15zM10 20.500a2.200 2.200 0 0 0 4 0',
  spark: 'M12 3.500l1.900 5.600 5.600 1.900-5.600 1.900L12 18.500l-1.900-5.600L4.500 11l5.600-1.900zM18.500 16v4M16.500 18h4',
  bag: 'M5 8.500h14V19H5zM9 8.500V5.500h6v3M9 12v4M15 12v4',
  seat: 'M7 4.500v8.500h8.500a2 2 0 0 1 2 2V20M7 13l-.500 3.500h10M10 9h4.500',
  quiet: 'M4 9.500v5h3.200L11.500 18V6L7.200 9.500ZM15.500 9.500l5 5M20.500 9.500l-5 5',
  family: 'M8 3.800a2.300 2.300 0 1 0 0 4.600 2.300 2.300 0 0 0 0-4.600ZM4 20v-5.500a4 4 0 0 1 8 0V20M17 10.500a1.900 1.900 0 1 0 0 3.800 1.900 1.900 0 0 0 0-3.800ZM14.200 20v-.300a2.800 2.800 0 0 1 5.600 0v.300',
  people: 'M9 5.500a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM3 19c.400-3.200 2.800-5 6-5s5.600 1.800 6 5M15.500 5.800a3 3 0 0 1 0 5.500M17 14.300c2.200.6 3.700 2.200 4 4.700',
  tag: 'M4.500 4.500h7l8 8-7 7-8-8zM8.300 8.300h.010',
  help: 'M12 3.800a8.200 8.200 0 1 0 0 16.400 8.200 8.200 0 0 0 0-16.400ZM9.700 9.700a2.400 2.400 0 1 1 3.400 2.300c-.800.4-1.100.9-1.100 1.700M12 16.600h.010',
  split: 'M12 20v-6.500c0-3-6-2.500-6-7.500M12 13.500c0-3 6-2.500 6-7.500M3.500 8 6 5.500 8.500 8M15.500 8 18 5.500 20.500 8',
  trash: 'M5 7h14M9.5 7V4.5h5V7M7 7l.8 12.5h8.4L17 7',
}
export type IconName = keyof typeof P
export function Icon({ name, size = 22, fill, label }: { name: IconName; size?: number; fill?: boolean; label?: string }) {
  return (
    <svg className="icon" width={size} height={size} viewBox="0 0 24 24" fill={fill ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <path d={P[name]} />
    </svg>
  )
}
export const modeIcon = (m?: Mode): IconName =>
  m === 'bus' || m === 'coach' || m === 'tram' ? 'bus' : m === 'ferry' ? 'ferry' : m === 'walk' ? 'walk' : m === undefined ? 'pin' : 'train'

export function Logo({ size = 28 }: { size?: number }) {
  // Bildfahrplan: zwei Züge kreuzen sich auf dem Raster aus Zeit und Weg
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="6" fill="var(--logo-bg)" />
      <path d="M7 10.5h18M7 16h18M7 21.5h18" stroke="var(--logo-fg)" strokeWidth="1.4" opacity=".45" />
      <path d="M8 24 14 16h4l6-8" stroke="var(--logo-fg)" strokeWidth="3.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M8 8l4.4 5.8M19.6 18.2 24 24" stroke="var(--logo-fg)" strokeWidth="3.2" fill="none" strokeLinecap="round" />
    </svg>
  )
}
