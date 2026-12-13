import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'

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
      <h1>Locare</h1>
    )}
  </StrictMode>,
)
