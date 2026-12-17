import { registerSW } from 'virtual:pwa-register'

let registration: ServiceWorkerRegistration | undefined

/**
 * Enregistre le service worker (fonctionnement hors connexion).
 * Les mises à jour sont cherchées au lancement, quand on revient dans l'appli et toutes les 30 minutes :
 * dès qu'une nouvelle version est prête, l'appli se recharge toute seule (une séance en cours est conservée).
 */
export function initPwa() {
  if (!('serviceWorker' in navigator)) return
  registerSW({
    immediate: true,
    onRegisteredSW(_url, r) {
      if (!r) return
      registration = r
      const check = () => {
        if (navigator.onLine) r.update().catch(() => {})
      }
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') check()
      })
      setInterval(check, 30 * 60 * 1000)
    },
  })
}

/** Cherche une mise à jour tout de suite. Renvoie 'found', 'none' ou 'unavailable'. */
export async function checkForUpdate(): Promise<'found' | 'none' | 'unavailable'> {
  if (!registration || !navigator.onLine) return 'unavailable'
  await registration.update()
  return registration.installing || registration.waiting ? 'found' : 'none'
}

export const BUILD_DATE = __BUILD_DATE__
