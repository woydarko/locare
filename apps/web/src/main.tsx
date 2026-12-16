import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './ui/App'
import { installUiSound } from './ui/ui-sound'
import { menuFontSize } from './game/scale'
import './ui/theme.css'

// Fiber code is loaded only on demand (plan Global Constraints): the spike page is a lazy chunk.
// Dev server only: production builds drop the spike page entirely.
const SpikePage = import.meta.env.DEV ? lazy(() => import('./dev/SpikePage')) : null
const isSpike = SpikePage !== null && new URLSearchParams(location.search).has('spike')

const setMenuFont = () => document.documentElement.style.setProperty('--font-size', `${menuFontSize(devicePixelRatio)}px`)
setMenuFont()
addEventListener('resize', setMenuFont) // also fires when the zoom or the monitor changes
installUiSound()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {isSpike && SpikePage ? (
      <Suspense fallback={<p>Loading Fiber...</p>}>
        <SpikePage />
      </Suspense>
    ) : (
      <App />
    )}
  </StrictMode>,
)
