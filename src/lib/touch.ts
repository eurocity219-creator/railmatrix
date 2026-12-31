/** Kurzes Tippgefühl. Android kann vibrieren, das iPhone gibt beim Umlegen eines Schalters einen kleinen Impuls. */
let knob: HTMLLabelElement | undefined
let last = 0
let still = false
/** In den Einstellungen abschaltbar */
export const hush = (v: boolean) => { still = v }
export function tap(strong = false) {
  const now = Date.now()
  if (still || now - last < 40) return
  last = now
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  if (typeof navigator.vibrate === 'function') {
    navigator.vibrate(strong ? [12, 40, 18] : 8)
    return
  }
  if (!knob) {
    knob = document.createElement('label')
    knob.setAttribute('aria-hidden', 'true')
    knob.style.cssText = 'position:fixed;left:-99px;top:0;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none'
    const input = document.createElement('input')
    input.type = 'checkbox'
    input.tabIndex = -1
    input.setAttribute('switch', '')
    knob.append(input)
    document.body.append(knob)
  }
  knob.click()
}
/** Jede Schaltfläche fühlt sich gleich an, ohne dass jede einzeln daran denken muss. */
export function feel() {
  document.addEventListener('click', (e) => {
    if (!e.isTrusted) return
    if ((e.target as Element).closest?.('button, a[href], summary, .switch')) tap()
  }, { passive: true })
}
