import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './ui/App'
import '@fontsource/pixelify-sans/400.css'
import '@fontsource/pixelify-sans/700.css'
import './ui/theme.css'

// Fiber code is loaded only on demand (plan Global Constraints): the spike page is a lazy chunk.
const SpikePage = lazy(() => import('./dev/SpikePage'))
const isSpike = new URLSearchParams(location.search).has('spike')

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {isSpike ? (
      <Suspense fallback={<p>Loading Fiber...</p>}>
        <SpikePage />
      </Suspense>
    ) : (
      <App />
    )}
  </StrictMode>,
)
