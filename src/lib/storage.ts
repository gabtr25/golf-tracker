import { repo } from '../data/repository'

/**
 * Demande au navigateur de ne pas effacer nos données (stockage persistant)
 * et mémorise le résultat pour l'afficher dans Réglages.
 * Appelée à chaque lancement tant que ce n'est pas accordé : une fois l'application
 * installée (fenêtre autonome), Chrome et Edge l'accordent en général sans rien demander.
 */
export async function initPersistentStorage(): Promise<boolean | null> {
  try {
    if (!navigator.storage?.persist) {
      await repo.setMeta('persistGranted', null)
      return null
    }
    const already = await navigator.storage.persisted()
    const granted = already || (await navigator.storage.persist())
    await repo.setMeta('persistGranted', granted)
    return granted
  } catch {
    await repo.setMeta('persistGranted', null)
    return null
  }
}
