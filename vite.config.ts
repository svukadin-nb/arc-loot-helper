import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    // Makes the site an installable app that works offline: a web app
    // manifest, and a service worker that stores the whole site (page, code,
    // data and thumbnails, about 3 MB) on the device.
    VitePWA({
      // A new build (e.g. the daily data update) replaces the stored copy the
      // next time the app is opened online, and the page reloads onto it.
      // Filters and settings are in localStorage, so the reload loses nothing.
      registerType: 'autoUpdate',
      manifest: {
        name: 'ARC Loot Helper',
        short_name: 'ARC Loot',
        description:
          'Every ARC Raiders loot item: what it recycles into, what it is crafted from, and its value.',
        display: 'standalone',
        background_color: '#111317',
        theme_color: '#111317',
        // start_url and scope default to Vite's base, so they follow BASE_PATH.
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'maskable-icon-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // Everything the site needs, thumbnails included, so it all works offline.
        globPatterns: ['**/*.{js,css,html,ico,png,webp}'],
        // Remove copies stored by older versions of the service worker.
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  // GitHub Pages serves the site under /<repo>/, so the deploy workflow sets
  // BASE_PATH; locally the app stays at the root of the dev server.
  base: process.env.BASE_PATH || '/',
})
