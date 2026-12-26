import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import App from './App.tsx'

// Install the service worker that keeps the app working offline (see
// vite.config.ts). When a new version is deployed, it downloads in the
// background and the page reloads onto it once ready.
registerSW({ immediate: true })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
