/** Réglages de l'application (valeurs non traduites). */

/**
 * Période où la carte « Ta saison est terminée » s'affiche sur l'Accueil.
 * Mois de 1 à 12. La fenêtre chevauche le Nouvel An (30 octobre → 30 avril).
 */
export const WRAPPED_CARD_WINDOW = {
  start: { month: 10, day: 30 },
  end: { month: 4, day: 30 },
} as const

/** Distance de marche approximative par trou (km) — affichée avec « environ ». */
export const KM_PER_HOLE = 0.45

/** Avance automatique des diapositives du bilan (ms). */
export const STORY_SLIDE_MS = 7000
