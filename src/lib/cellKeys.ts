/**
 * Logique clavier d'une cellule de la carte de pointage (fonction pure, testée).
 *
 * - Chiffre 2–9 : inscrit le score et passe au trou suivant.
 * - « 1 » : attend un 2e chiffre (10, 11…) ou Tab/Entrée (trou d'un coup).
 * - Flèches gauche/droite : déplacement. Haut/bas : +1 / −1.
 * - Retour arrière : efface; sur une case vide, revient au trou précédent.
 */
export type Move = 'next' | 'prev' | 'none'

export interface CellKeyOptions {
  min: number
  max: number
  /** Valeur proposée par Haut/Bas sur une case vide (ex. : le par). */
  emptyStart: number
  /** Ligne des scores : « 1 » attend un 2e chiffre. Putts : chaque chiffre avance. */
  twoDigits: boolean
}

export interface CellKeyResult {
  /** true : empêcher le comportement par défaut du navigateur. */
  handled: boolean
  /** undefined = valeur inchangée. */
  value?: number | null
  pending: boolean
  move: Move
}

export function cellKey(
  key: string,
  current: number | null,
  pending: boolean,
  opts: CellKeyOptions,
  shift = false,
): CellKeyResult {
  const keep: CellKeyResult = { handled: true, pending, move: 'none' }

  if (/^[0-9]$/.test(key)) {
    const d = Number(key)
    if (opts.twoDigits && pending) {
      const v = 10 + d
      return v <= opts.max
        ? { handled: true, value: v, pending: false, move: 'next' }
        : { handled: true, pending: false, move: 'none' }
    }
    if (opts.twoDigits && d === 1) {
      return { handled: true, value: 1, pending: true, move: 'none' }
    }
    if (d < opts.min || d > opts.max) return { ...keep, pending: false }
    return { handled: true, value: d, pending: false, move: 'next' }
  }

  switch (key) {
    case 'Enter':
    case 'ArrowRight':
      return { handled: true, pending: false, move: 'next' }
    case 'ArrowLeft':
      return { handled: true, pending: false, move: 'prev' }
    case 'Tab':
      return { handled: true, pending: false, move: shift ? 'prev' : 'next' }
    case 'ArrowUp':
      return {
        handled: true,
        pending: false,
        move: 'none',
        value: current === null ? opts.emptyStart : Math.min(opts.max, current + 1),
      }
    case 'ArrowDown':
      return {
        handled: true,
        pending: false,
        move: 'none',
        value: current === null ? opts.emptyStart : Math.max(opts.min, current - 1),
      }
    case 'Backspace':
      return current === null
        ? { handled: true, pending: false, move: 'prev' }
        : { handled: true, pending: false, move: 'none', value: null }
    case 'Delete':
      return { handled: true, pending: false, move: 'none', value: null }
  }

  // Autres caractères imprimables : bloqués. Touches spéciales (Échap, F5…) : laissées au navigateur.
  if (key.length === 1) return keep
  return { handled: false, pending, move: 'none' }
}
