import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// Vite forwards requests to FastAPI so the browser can use the same session cookie on both servers.
export default defineConfig({
  plugins: [react()],
  // Give React tests a browser-like page without launching a real browser.
  test: {
    environment: 'jsdom',
    setupFiles: './src/tests/setup.ts',
  },
  server: {
    proxy: { '/api': 'http://127.0.0.1:8000' },
  },
})
