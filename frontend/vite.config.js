
import { defineConfig } from 'vite'
import process from 'node:process'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  cacheDir: process.env.TEST_API_TARGET ? 'node_modules/.vite-test' : undefined,
  plugins: [
    react(),
    tailwindcss(),
  ],
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': process.env.TEST_API_TARGET || 'http://localhost:5000',
    },
  },
})

