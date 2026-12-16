import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './ui/App'
import { installUiSound } from './ui/ui-sound'
import { menuFontSize } from './game/scale'
import './ui/theme.css'

// Fiber code is loaded only on demand (plan Global Constraints): the spike page is a lazy chunk.
// Dev server only: production builds drop the spike page entirely.
const SpikePage = import.meta.env.DEV ? lazy(() => import('./dev/SpikePage')) : null
// Dev server only too: every panel with made-up data (/?panels=armory).
const PanelsPage = import.meta.env.DEV ? lazy(() => import('./dev/PanelsPage')) : null
const isPanels = PanelsPage !== null && new URLSearchParams(location.search).has('panels')
const isSpike = SpikePage !== null && new URLSearchParams(location.search).has('spike')

const setMenuFont = () => document.documentElement.style.setProperty('--font-size', `${menuFontSize(devicePixelRatio)}px`)
setMenuFont()
addEventListener('resize', setMenuFont) // also fires when the zoom or the monitor changes
installUiSound()

// A page opened before a deploy asks for files that no longer exist. Load the new page, at most once a minute.
addEventListener('vite:preloadError', () => {
  const last = Number(sessionStorage.getItem('locare-reloaded') ?? 0)
  if (Date.now() - last < 60_000) return
  sessionStorage.setItem('locare-reloaded', String(Date.now()))
  location.reload()
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {isSpike && SpikePage ? (
      <Suspense fallback={<p>Loading Fiber...</p>}>
        <SpikePage />
      </Suspense>
    ) : isPanels && PanelsPage ? (
      <Suspense fallback={null}><PanelsPage /></Suspense>
    ) : (
      <App />
    )}
  </StrictMode>,
)
