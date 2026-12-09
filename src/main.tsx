import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { ErrorBoundary } from './components/ErrorBoundary'
import { initPersistentStorage } from './lib/storage'
import { cleanupLegacyServiceWorker } from './lib/pwa'

void initPersistentStorage()
// Le service worker (vite-plugin-pwa) est inscrit par <UpdateBanner /> ; ici on nettoie l'ancien cache écrit à la main.
void cleanupLegacyServiceWorker()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)
