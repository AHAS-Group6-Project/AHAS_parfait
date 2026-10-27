import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  server: {
    // Send every /api request to the Express backend on port 5000.
    proxy: {
      '/api': 'http://localhost:5000',
    },
  },
})
