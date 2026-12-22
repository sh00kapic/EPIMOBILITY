import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Vite forwards requests to FastAPI so the browser can use the same session cookie on both servers.
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: { '/api': 'http://127.0.0.1:8000' },
  },
})
