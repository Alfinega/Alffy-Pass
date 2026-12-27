import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  build: { target: 'chrome122', modulePreload: false, rollupOptions: { input: ['popup.html', 'offscreen.html'] } },
  worker: { format: 'es' },
})
