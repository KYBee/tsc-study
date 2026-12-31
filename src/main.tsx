import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import { App } from './app/App'
import { androidApp, installAndroidSpeech } from './features/today/nativeApp'
import './styles/tokens.css'
import './styles/base.css'
import './styles/components.css'

installAndroidSpeech()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// The Android app serves its own files, which a service worker cannot reach.
if (import.meta.env.PROD && !androidApp() && 'serviceWorker' in navigator) {
  void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {
    // The app still works online when the browser blocks service workers.
  })
}
