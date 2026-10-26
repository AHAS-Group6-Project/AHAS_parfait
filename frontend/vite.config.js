import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // Same-origin /api calls let the httpOnly auth cookie flow without CORS tricks.
    proxy: {
      '/api': 'http://localhost:5000',
    },
  },
})
