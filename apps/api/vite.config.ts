import { defineConfig } from 'vite'

/** One file with everything in it, so the server needs no install. PGlite is only for local use. */
export default defineConfig({
  build: { ssr: 'src/server.ts', target: 'node22', outDir: 'dist', rollupOptions: { output: { entryFileNames: 'server.js' } } },
  ssr: { noExternal: true, external: ['@electric-sql/pglite', 'pg-native'] },
})
