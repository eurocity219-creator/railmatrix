import '@fontsource-variable/sofia-sans/wght.css'
import '@fontsource-variable/sofia-sans-condensed/wght.css'
import './styles/app.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './app.tsx'
import { keepSynced } from './lib/account.ts'
import { settings } from './lib/store.ts'
import { feel, hush } from './lib/touch.ts'

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)

hush(!!settings.get().still)
feel()
if (import.meta.env.VITE_DEMO_ONLY !== '1') keepSynced()

if ('serviceWorker' in navigator && import.meta.env.PROD && import.meta.env.VITE_DEMO_ONLY !== '1') {
  window.addEventListener('load', () => void navigator.serviceWorker.register('/sw.js').catch(() => {}))
}
