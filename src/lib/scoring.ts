import type { HolesPlayed, Round } from '../data/db'

/** Champs nécessaires aux calculs (permet de calculer sur un formulaire non sauvegardé). */
export type ScoredRound = Pick<
  Round,
  'entryMode' | 'scores' | 'parsSnapshot' | 'holesPlayed' | 'shortened' | 'totalScore'
> &
  Partial<Pick<Round, 'status'>>

export type HoleResult = 'eagle' | 'birdie' | 'par' | 'bogey' | 'double'

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0)

/** Nombre de trous saisis (mode carte). */
export function holesEntered(scores: (number | null)[]): number {
  return scores.filter((s) => s !== null).length
}

/** Score total : somme des trous saisis, ou le total saisi. null si rien. */
export function roundTotal(r: ScoredRound): number | null {
  if (r.entryMode === 'total') return r.totalScore ?? null
  const played = r.scores.filter((s): s is number => s !== null)
  return played.length ? sum(played) : null
}

/**
 * Par de la partie. En mode carte, seuls les trous joués comptent quand
 * la partie est écourtée (ou incomplète), afin que l'écart au par reste juste.
 */
export function roundPar(r: ScoredRound): number {
  if (r.entryMode === 'total') return sum(r.parsSnapshot)
  const anyBlank = r.scores.some((s) => s === null)
  if (!anyBlank) return sum(r.parsSnapshot)
  return sum(r.parsSnapshot.filter((_, i) => r.scores[i] != null))
}

/** Écart au par (score − par). null si aucun score. */
export function vsPar(r: ScoredRound): number | null {
  const total = roundTotal(r)
  return total === null ? null : total - roundPar(r)
}

/** Classe un trou selon le résultat par rapport au par. */
export function classifyHole(score: number, par: number): HoleResult {
  const d = score - par
  if (d <= -2) return 'eagle'
  if (d === -1) return 'birdie'
  if (d === 0) return 'par'
  if (d === 1) return 'bogey'
  return 'double'
}

/** Numéro de trou réel (1–18) pour l'index i des trous joués. */
export function holeNumber(holesPlayed: HolesPlayed, i: number): number {
  return holesPlayed === 'back9' ? i + 10 : i + 1
}

export interface Subtotal {
  /** null si aucun trou saisi dans cette moitié. */
  score: number | null
  par: number
  entered: number
  holes: number
}

export interface Subtotals {
  aller: Subtotal | null
  retour: Subtotal | null
}

function sub(scores: (number | null)[], pars: number[]): Subtotal {
  const played = scores.filter((s): s is number => s !== null)
  return {
    score: played.length ? sum(played) : null,
    par: sum(pars),
    entered: played.length,
    holes: pars.length,
  }
}

/** Sous-totaux ALLER (1–9) et RETOUR (10–18) selon les trous joués. */
export function subtotals(
  scores: (number | null)[],
  pars: number[],
  holesPlayed: HolesPlayed,
): Subtotals {
  switch (holesPlayed) {
    case '18':
      return {
        aller: sub(scores.slice(0, 9), pars.slice(0, 9)),
        retour: sub(scores.slice(9, 18), pars.slice(9, 18)),
      }
    case 'back9':
      return { aller: null, retour: sub(scores, pars) }
    default:
      return { aller: sub(scores, pars), retour: null }
  }
}

/** Complète et non écourtée : compte dans les moyennes (les deux modes). */
export function isEligibleForAverages(r: ScoredRound): boolean {
  return (r.status ?? 'complete') === 'complete' && !r.shortened && roundTotal(r) !== null
}

/** Statistiques par trou : seulement le mode carte (les parties écourtées comptent pour les trous joués). */
export function isEligibleForHoleStats(r: ScoredRound): boolean {
  return r.entryMode === 'holes'
}

/** « E », « +3 », « −2 » (vrai signe moins). */
export function formatVsPar(d: number | null): string {
  if (d === null) return '–'
  if (d === 0) return 'E'
  return d > 0 ? `+${d}` : `−${Math.abs(d)}`
}

/** Pars des trous joués à partir des pars du parcours. */
export function parsForHoles(coursePars: number[], holesPlayed: HolesPlayed): number[] {
  if (holesPlayed === 'front9') return coursePars.slice(0, 9)
  if (holesPlayed === 'back9') return coursePars.slice(9, 18)
  return coursePars.slice()
}

/** Nombre de trous pour une option de trous joués. */
export function holesCountFor(holesPlayed: HolesPlayed): number {
  return holesPlayed === '18' ? 18 : 9
}

/** Partie de 18 trous (les moyennes de score se calculent sur 18 trous). */
export function is18(r: Pick<Round, 'holesPlayed'>): boolean {
  return r.holesPlayed === '18'
}
