import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Fiber WASM needs SharedArrayBuffer, which requires cross-origin isolation.
const isolationHeaders = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
}

// Same CSP as public/_headers. Preview only: React Refresh injects an inline script in dev.
const CSP = "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; connect-src 'self' https://testnet.ckbapp.dev https://testnet.ckb.dev wss://bottle.fiber.channel; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; font-src 'self'"

export default defineConfig({
  plugins: [react()],
  server: { headers: isolationHeaders },
  preview: { headers: { ...isolationHeaders, 'Content-Security-Policy': CSP } },
})
