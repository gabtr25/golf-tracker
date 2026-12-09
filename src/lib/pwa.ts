/**
 * Petits utilitaires « application installable » : ancien service worker,
 * mode autonome (fenêtre d'application), invite d'installation.
 */

const LEGACY_CACHES = ['golf-tracker-v1']

/**
 * L'ancien service worker écrit à la main portait le même nom (sw.js) : le nouveau le remplace
 * dans la même inscription. On supprime ici son cache, devenu inutile.
 * En développement, on désinscrit tout service worker resté d'un ancien build (il servirait de vieux fichiers).
 */
export async function cleanupLegacyServiceWorker() {
  try {
    if ('caches' in window) {
      const keys = await caches.keys()
      await Promise.all(keys.filter((k) => LEGACY_CACHES.includes(k)).map((k) => caches.delete(k)))
    }
    if (import.meta.env.DEV && 'serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations()
      await Promise.all(regs.map((r) => r.unregister()))
    }
  } catch {
    /* rien de grave */
  }
}

/** L'application tourne-t-elle dans sa propre fenêtre (installée) ? */
export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    // Safari (Dock / écran d'accueil)
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  )
}

/* ------------------------------------------------------------------ */
/* Invite d'installation (Chrome / Edge)                               */
/* ------------------------------------------------------------------ */

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

let deferred: BeforeInstallPromptEvent | null = null
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((l) => l())

if (typeof window !== 'undefined') {
  // À écouter dès le chargement : l'événement arrive tôt, avant l'ouverture de Réglages.
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    deferred = e as BeforeInstallPromptEvent
    notify()
  })
  window.addEventListener('appinstalled', () => {
    deferred = null
    notify()
  })
}

export const canPromptInstall = () => deferred !== null

export function onInstallAvailabilityChange(cb: () => void) {
  listeners.add(cb)
  return () => listeners.delete(cb)
}

/** Affiche la vraie fenêtre d'installation du navigateur. */
export async function promptInstall(): Promise<boolean> {
  if (!deferred) return false
  const ev = deferred
  deferred = null
  notify()
  await ev.prompt()
  const { outcome } = await ev.userChoice
  return outcome === 'accepted'
}
