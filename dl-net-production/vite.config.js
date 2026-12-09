import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // The .env file lives in dl-net-production-frontend/
  envDir: '..',
})
