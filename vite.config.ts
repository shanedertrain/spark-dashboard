import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

// Offline-first build: everything is bundled into dist/ (index.html + hashed assets/), which is
// committed to git and served by FastAPI StaticFiles on the Spark. No CDN, no runtime fetches to
// external hosts. `base: '/assets/' would break the '/'-served index — Vite's default base '/'
// emits /assets/…hash.js refs that match the app.py StaticFiles mount at /assets.
export default defineConfig({
  plugins: [react()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    // Deterministic-ish output so a rebuild of unchanged source yields an unchanged dist (the
    // verify-dist gate diffs the committed bundle against a fresh build).
    chunkSizeWarningLimit: 1500,
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/vitest.setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    css: false,
  },
})
