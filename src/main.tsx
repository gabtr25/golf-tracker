import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { ErrorBoundary } from './components/ErrorBoundary'
import { initPersistentStorage } from './lib/storage'
import { repo } from './data/repository'
import { cleanupLegacyServiceWorker } from './lib/pwa'

// Premier lancement : parcours de la région préchargés (une seule fois dans la vie de l'application).
void repo.seedPresetCourses()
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
