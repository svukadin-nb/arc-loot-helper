import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // GitHub Pages serves the site under /<repo>/, so the deploy workflow sets
  // BASE_PATH; locally the app stays at the root of the dev server.
  base: process.env.BASE_PATH || '/',
})
