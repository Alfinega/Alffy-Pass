import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

/**
 * The built app may load only its own files and may not contact anything (connect-src 'none').
 * 'wasm-unsafe-eval' lets libsodium's WebAssembly start; it does not allow eval.
 * Workers take their policy from their own response, so it has to be a header, not a meta tag.
 * Any real host must send this same header.
 */
const POLICY = [
  "default-src 'none'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "worker-src 'self'",
  "style-src 'self'",
  "font-src 'self'",
  "img-src 'self' data:",
  "connect-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
].join('; ')

export default defineConfig({
  plugins: [react()],
  worker: { format: 'es' },
  build: { target: 'es2022', assetsInlineLimit: 0 },
  // The vault belongs to the address, port included, so the port must never drift.
  server: { host: '127.0.0.1', port: 5173, strictPort: true },
  preview: {
    host: '127.0.0.1',
    port: 4173,
    strictPort: true,
    headers: {
      'Content-Security-Policy': POLICY,
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cache-Control': 'no-store',
    },
  },
})
