/** Ortszeit einer Bahn in UTC umrechnen, auch über die Zeitumstellung hinweg. */
const formats = new Map<string, Intl.DateTimeFormat>()
function parts(ms: number, tz: string) {
  let f = formats.get(tz)
  if (!f) {
    f = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
    formats.set(tz, f)
  }
  const p: Record<string, string> = {}
  for (const x of f.formatToParts(ms)) p[x.type] = x.value
  return p
}
export function localToUtc(y: number, mo: number, d: number, h: number, mi: number, tz: string): number {
  const wall = Date.UTC(y, mo - 1, d, h, mi)
  let t = wall
  for (let i = 0; i < 2; i++) {
    const p = parts(t, tz)
    const seen = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second)
    t += wall - seen
  }
  return t
}
/** Datum einer Zeit in einer Zeitzone als YYYY-MM-DD */
export function localDate(ms: number, tz: string): string {
  const p = parts(ms, tz)
  return `${p.year}-${p.month}-${p.day}`
}
export function localTime(ms: number, tz: string): string {
  const p = parts(ms, tz)
  return `${p.hour}:${p.minute}`
}
export const iso = (ms: number) => new Date(ms).toISOString()
export const mins = (a: string, b: string) => Math.round((Date.parse(a) - Date.parse(b)) / 60000)
