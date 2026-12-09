/**
 * Badges — CALCULÉS à partir des parties (jamais stockés comme vérité).
 * Seule la liste des badges « déjà vus » est mémorisée (pour la fête des nouveaux badges).
 * Les partenaires de jeu ne sont jamais utilisés.
 */
import type { Course, Round } from '../data/db'
import {
  is18,
  isEligibleForAverages,
  isEligibleForHoleStats,
  roundTotal,
} from './scoring'
import { fullPutts, mean } from './stats'
import { seasonOf } from './format'
import { t } from '../i18n/fr'

export type BadgeCategory = 'progression' | 'fun'

/** Clé d'icône (dessinée par components/BadgeIcon.tsx). */
export type BadgeIconKey =
  | 'card'
  | 'target'
  | 'bird'
  | 'eagle'
  | 'ace'
  | 'shield'
  | 'heart'
  | 'trophy'
  | 'trend'
  | 'compass'
  | 'home'
  | 'umbrella'
  | 'shoe'
  | 'ghost'
  | 'putter'
  | 'clock'
  | 'sprout'

export interface BadgeResult {
  unlocked: boolean
  /** Date (ISO) de la partie qui a rempli la condition la première fois. */
  unlockedAt?: string
  progress?: { current: number; target: number }
  /** Détails pour l'affichage (ex. le trou maudit). */
  context?: { courseName?: string; hole?: number }
}

export interface BadgeDef {
  id: string
  category: BadgeCategory
  icon: BadgeIconKey
  evaluate: (rounds: Round[], courses: Course[]) => BadgeResult
}

export interface Badge extends BadgeResult {
  id: string
  name: string
  description: string
  category: BadgeCategory
  icon: BadgeIconKey
}

/* ------------------------------------------------------------------ */
/* Utilitaires                                                         */
/* ------------------------------------------------------------------ */

/** Parties complètes, de la plus ancienne à la plus récente. */
export function chronological(rounds: Round[]): Round[] {
  return rounds
    .filter((r) => r.status === 'complete')
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt))
}

const eligible18 = (rs: Round[]) => rs.filter((r) => is18(r) && isEligibleForAverages(r))

const LOCKED: BadgeResult = { unlocked: false }

const found = (r: Round | undefined, extra: Partial<BadgeResult> = {}): BadgeResult =>
  r ? { unlocked: true, unlockedAt: r.date, ...extra } : { ...LOCKED, ...extra }

/** Première partie dont un trou joué remplit le test. */
function firstHole(rs: Round[], test: (score: number, par: number) => boolean): Round | undefined {
  return rs.find(
    (r) => isEligibleForHoleStats(r) && r.scores.some((s, i) => s != null && test(s, r.parsSnapshot[i])),
  )
}

/** Badge à compteur : débloqué à la partie où le compteur atteint `target`. */
function counting(
  rs: Round[],
  target: number,
  keyOf: (r: Round) => string | null,
  mode: 'distinct' | 'max',
): BadgeResult {
  const counts = new Map<string, number>()
  let unlockedAt: string | undefined
  for (const r of rs) {
    const k = keyOf(r)
    if (k === null) continue
    counts.set(k, (counts.get(k) ?? 0) + 1)
    const current = mode === 'distinct' ? counts.size : Math.max(...counts.values())
    if (!unlockedAt && current >= target) unlockedAt = r.date
  }
  const current = mode === 'distinct' ? counts.size : counts.size ? Math.max(...counts.values()) : 0
  return {
    unlocked: !!unlockedAt,
    unlockedAt,
    progress: { current: Math.min(current, target), target },
  }
}

function under(limit: number): BadgeDef['evaluate'] {
  return (rounds) => found(eligible18(chronological(rounds)).find((r) => roundTotal(r)! < limit))
}

/* ------------------------------------------------------------------ */
/* Définitions                                                         */
/* ------------------------------------------------------------------ */

export const BADGE_DEFS: BadgeDef[] = [
  /* ---------- Progression ---------- */
  {
    id: 'premiere-carte',
    category: 'progression',
    icon: 'card',
    evaluate: (rounds) => found(chronological(rounds)[0]),
  },
  { id: 'sous-100', category: 'progression', icon: 'target', evaluate: under(100) },
  { id: 'sous-95', category: 'progression', icon: 'target', evaluate: under(95) },
  { id: 'sous-90', category: 'progression', icon: 'target', evaluate: under(90) },
  { id: 'sous-85', category: 'progression', icon: 'target', evaluate: under(85) },
  {
    id: 'premier-oiselet',
    category: 'progression',
    icon: 'bird',
    evaluate: (rounds) => found(firstHole(chronological(rounds), (s, p) => s <= p - 1)),
  },
  {
    id: 'aigle-royal',
    category: 'progression',
    icon: 'eagle',
    evaluate: (rounds) => found(firstHole(chronological(rounds), (s, p) => s <= p - 2)),
  },
  {
    id: 'trou-dun-coup',
    category: 'progression',
    icon: 'ace',
    evaluate: (rounds) => found(firstHole(chronological(rounds), (s) => s === 1)),
  },
  {
    id: 'neuf-propre',
    category: 'progression',
    icon: 'shield',
    evaluate: (rounds) =>
      found(
        chronological(rounds).find((r) => {
          if (!isEligibleForHoleStats(r)) return false
          const segments = r.holesPlayed === '18' ? [[0, 9], [9, 18]] : [[0, 9]]
          return segments.some(([a, b]) => {
            const seg = r.scores.slice(a, b)
            return seg.length === 9 && seg.every((s, k) => s != null && s - r.parsSnapshot[a + k] <= 1)
          })
        }),
      ),
  },
  {
    id: 'sans-degat',
    category: 'progression',
    icon: 'heart',
    evaluate: (rounds) =>
      found(
        eligible18(chronological(rounds)).find(
          (r) => r.entryMode === 'holes' && r.scores.every((s, i) => s != null && s - r.parsSnapshot[i] <= 2),
        ),
      ),
  },
  {
    id: 'record-perso',
    category: 'progression',
    icon: 'trophy',
    evaluate: (rounds) => {
      let best: number | null = null
      for (const r of eligible18(chronological(rounds))) {
        const total = roundTotal(r)!
        if (best !== null && total < best) return found(r)
        best = best === null ? total : Math.min(best, total)
      }
      return LOCKED
    },
  },
  {
    id: 'en-progres',
    category: 'progression',
    icon: 'trend',
    evaluate: (rounds) => {
      const rs = eligible18(chronological(rounds))
      const years = [...new Set(rs.map((r) => seasonOf(r.date)))].sort((a, b) => a - b)
      for (let i = 1; i < years.length; i++) {
        const prev = rs.filter((r) => seasonOf(r.date) === years[i - 1])
        if (prev.length < 5) continue
        const prevAvg = mean(prev.map((r) => roundTotal(r)!))!
        const cur = rs.filter((r) => seasonOf(r.date) === years[i])
        // Le badge tombe à la partie où la moyenne courante (≥ 5 parties) passe sous celle de la saison précédente.
        for (let k = 5; k <= cur.length; k++) {
          const avg = mean(cur.slice(0, k).map((r) => roundTotal(r)!))!
          if (avg < prevAvg) return found(cur[k - 1])
        }
      }
      return LOCKED
    },
  },

  /* ---------- Pour le plaisir ---------- */
  {
    id: 'exploratrice',
    category: 'fun',
    icon: 'compass',
    evaluate: (rounds) => counting(chronological(rounds), 5, (r) => r.courseId, 'distinct'),
  },
  {
    id: 'fidele',
    category: 'fun',
    icon: 'home',
    evaluate: (rounds) => counting(chronological(rounds), 10, (r) => r.courseId, 'max'),
  },
  {
    id: 'brave-la-pluie',
    category: 'fun',
    icon: 'umbrella',
    evaluate: (rounds) => counting(chronological(rounds), 3, (r) => (r.weather === 'pluie' ? 'pluie' : null), 'max'),
  },
  {
    id: 'marathonienne',
    category: 'fun',
    icon: 'shoe',
    evaluate: (rounds) => counting(chronological(rounds), 20, (r) => String(seasonOf(r.date)), 'max'),
  },
  {
    id: 'trou-maudit',
    category: 'fun',
    icon: 'ghost',
    evaluate: (rounds, courses) => {
      const target = 5
      const counts = new Map<string, number>()
      let hit: { r: Round; courseId: string; hole: number } | null = null
      for (const r of chronological(rounds)) {
        if (!isEligibleForHoleStats(r)) continue
        r.scores.forEach((s, i) => {
          if (s == null || s - r.parsSnapshot[i] < 1) return // boguey ou pire seulement
          const hole = r.holesPlayed === 'back9' ? i + 10 : i + 1
          const key = `${r.courseId}#${hole}`
          const n = (counts.get(key) ?? 0) + 1
          counts.set(key, n)
          if (!hit && n >= target) hit = { r, courseId: r.courseId, hole }
        })
      }
      const current = counts.size ? Math.max(...counts.values()) : 0
      const progress = { current: Math.min(current, target), target }
      if (!hit) return { ...LOCKED, progress }
      const h = hit as { r: Round; courseId: string; hole: number }
      const courseName = courses.find((c) => c.id === h.courseId)?.name ?? h.r.courseNameSnapshot
      return { unlocked: true, unlockedAt: h.r.date, progress, context: { courseName, hole: h.hole } }
    },
  },
  {
    id: 'putter-magique',
    category: 'fun',
    icon: 'putter',
    evaluate: (rounds) =>
      found(
        eligible18(chronological(rounds)).find((r) => {
          const p = fullPutts(r)
          return p !== null && p <= 30
        }),
      ),
  },
  {
    id: 'reguliere',
    category: 'fun',
    icon: 'clock',
    evaluate: (rounds) => {
      const rs = eligible18(chronological(rounds))
      for (let i = 2; i < rs.length; i++) {
        const tot = rs.slice(i - 2, i + 1).map((r) => roundTotal(r)!)
        if (Math.max(...tot) - Math.min(...tot) <= 3) return found(rs[i])
      }
      return LOCKED
    },
  },
  {
    id: 'pressee',
    category: 'fun',
    icon: 'sprout',
    evaluate: (rounds) => found(chronological(rounds).find((r) => Number(r.date.slice(5, 7)) < 5)),
  },
]

export const BADGE_COUNT = BADGE_DEFS.length

/** Évalue tous les badges. */
export function evaluateBadges(rounds: Round[], courses: Course[]): Badge[] {
  return BADGE_DEFS.map((def) => {
    const res = def.evaluate(rounds, courses)
    const text = t.badges.items[def.id]
    const description =
      def.id === 'trou-maudit' && res.unlocked && res.context?.courseName && res.context.hole
        ? t.badges.cursedHoleUnlocked(res.context.courseName, res.context.hole)
        : text.description
    return { id: def.id, category: def.category, icon: def.icon, name: text.name, description, ...res }
  })
}

/** Badges débloqués qui n'ont pas encore été vus. */
export function newlyUnlocked(badges: Badge[], seen: string[]): Badge[] {
  return badges.filter((b) => b.unlocked && !seen.includes(b.id))
}

/** Badges débloqués pendant une saison donnée. */
export function unlockedInSeason(badges: Badge[], year: number): Badge[] {
  return badges.filter((b) => b.unlocked && b.unlockedAt && seasonOf(b.unlockedAt) === year)
}
