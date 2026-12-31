/** Brücke zur späteren echten App (Ordner native). Im Browser gibt es sie nicht, dann bleibt der Knopf weg. */
interface Droid { start(id: string, ab: string, an: string): void; stop(): void }
interface Apple { messageHandlers?: { railmatrix?: { postMessage(m: Record<string, string>): void } } }
const w = window as unknown as { RailMatrixNative?: Droid; webkit?: Apple }
export const hasNative = () => !!(w.RailMatrixNative || w.webkit?.messageHandlers?.railmatrix)
export function showNative(x: { id: string; ab: string; an: string } | undefined) {
  const ios = w.webkit?.messageHandlers?.railmatrix
  if (x) { w.RailMatrixNative?.start(x.id, x.ab, x.an); ios?.postMessage({ op: 'start', ...x }) }
  else { w.RailMatrixNative?.stop(); ios?.postMessage({ op: 'stop' }) }
}
