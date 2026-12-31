import { type CSSProperties, useRef } from 'react'
import { tap } from '../lib/touch.ts'

/** Schieberegler mit Marken und einem kurzen Impuls bei jedem Schritt. */
export function Slider({ value, min, max, step = 1, label, text, marks, onChange }: { value: number; min: number; max: number; step?: number; label: string; text: string; marks?: [number, string][]; onChange(v: number): void }) {
  const last = useRef(value)
  const p = ((value - min) / (max - min || 1)) * 100
  return (
    <div className="slider" style={{ '--p': `${p}%` } as CSSProperties}>
      <input type="range" min={min} max={max} step={step} value={value} aria-label={label} aria-valuetext={text} onChange={(e) => {
        const v = Number(e.target.value)
        if (v !== last.current) {
          last.current = v
          tap(v === min || v === max)
        }
        onChange(v)
      }} />
      {marks ? <div className="slider-marks" aria-hidden="true">{marks.map(([v, s]) => <span key={v} style={{ left: `${((v - min) / (max - min || 1)) * 100}%` }} className={v <= value ? 'is-on' : ''}>{s}</span>)}</div> : null}
    </div>
  )
}
/** Schalter wie in den iPhone-Einstellungen */
export function Switch({ on, label, hint, onChange }: { on: boolean; label: string; hint?: string; onChange(v: boolean): void }) {
  return <label className="switch"><span>{label}{hint ? <small>{hint}</small> : null}</span><input type="checkbox" role="switch" checked={on} onChange={(e) => onChange(e.target.checked)} /></label>
}
