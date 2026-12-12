/**
 * Bilan de saison (« Wrapped ») — données pures, testées.
 * Les partenaires de jeu ne sont jamais utilisés.
 */
import type { Course, Round } from '../data/db'
import { KM_PER_HOLE, WRAPPED_CARD_WINDOW } from '../config'
import { holeNumber, roundTotal } from './scoring'
import {
  courseStats,
  happyPlace,
  holeEntries,
  holesPlayedIn,
  kpis,
  nemesisCourse,
  nemesisHole,
  favoriteHole,
  type CourseStatsRow,
  type NemesisHole,
} from './stats'
import { evaluateBadges, unlockedInSeason, type Badge } from './badges'
import { parseIsoDate, seasonOf } from './format'

export const SHORT_SEASON_MAX = 2 // < 3 parties → version courte

export type SlideId = 'intro' | 'volume' | 'score' | 'holes' | 'courses' | 'rhythm' | 'badges' | 'outro'

export interface WrappedData {
  year: number
  short: boolean
  volume: { rounds: number; holes: number; strokes: number; km: number }
  score: {
    avg18: number | null
    avg9: number | null
    best18: number | null
    prevYear: number | null
    prevAvg18: number | null
    /** avg18 − prevAvg18 (négatif = amélioration). */
    delta: number | null
  } | null
  holes: {
    birdiesOrBetter: number
    pars: number
    bestParStreak: number
    mostPars: { roundId: string; date: string; courseName: string; pars: number } | null
  } | null
  courses: {
    happy: CourseStatsRow | null
    nemesis: CourseStatsRow | null
    cursed: NemesisHole | null
    /** Trou fétiche de la saison (jamais le même que le trou maudit). */
    favorite: NemesisHole | null
  } | null
  rhythm: {
    busiestMonth: { month: number; rounds: number } | null
    longestGapDays: number | null
    /** 0 = dimanche … 6 = samedi */
    topWeekday: number | null
  } | null
  badges: Badge[]
}

const complete = (rs: Round[]) => rs.filter((r) => r.status === 'complete')
const byDate = (a: Round, b: Round) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt)

/** Saisons (années) avec au moins une partie complète, la plus récente d'abord. */
export function wrappedSeasons(rounds: Round[]): number[] {
  return [...new Set(complete(rounds).map((r) => seasonOf(r.date)))].sort((a, b) => b - a)
}

/** Valeur la plus fréquente (égalité → la plus petite clé). */
function mode(keys: number[]): { key: number; count: number } | null {
  if (!keys.length) return null
  const m = new Map<number, number>()
  for (const k of keys) m.set(k, (m.get(k) ?? 0) + 1)
  return [...m.entries()]
    .sort((a, b) => b[1] - a[1] || a[0] - b[0])
    .map(([key, count]) => ({ key, count }))[0]
}

export function buildWrapped(allRounds: Round[], courses: Course[], year: number): WrappedData {
  const done = complete(allRounds).sort(byDate)
  const rounds = done.filter((r) => seasonOf(r.date) === year)
  const short = rounds.length <= SHORT_SEASON_MAX

  /* Volume */
  const holes = rounds.reduce((a, r) => a + holesPlayedIn(r), 0)
  const strokes = rounds.reduce((a, r) => a + (roundTotal(r) ?? 0), 0)
  const volume = { rounds: rounds.length, holes, strokes, km: Math.round(holes * KM_PER_HOLE) }

  /* Score */
  const k = kpis(rounds)
  const prevYears = [...new Set(done.map((r) => seasonOf(r.date)))].filter((y) => y < year).sort((a, b) => b - a)
  let prevYear: number | null = null
  let prevAvg18: number | null = null
  for (const y of prevYears) {
    const avg = kpis(done.filter((r) => seasonOf(r.date) === y)).avg18
    if (avg !== null) {
      prevYear = y
      prevAvg18 = avg
      break
    }
  }
  const score =
    k.avg18 === null && k.avg9 === null
      ? null
      : {
          avg18: k.avg18,
          avg9: k.avg9,
          best18: k.best18,
          prevYear: k.avg18 !== null ? prevYear : null,
          prevAvg18: k.avg18 !== null ? prevAvg18 : null,
          delta: k.avg18 !== null && prevAvg18 !== null ? k.avg18 - prevAvg18 : null,
        }

  /* Trous */
  const entries = holeEntries(rounds)
  let holesData: WrappedData['holes'] = null
  if (entries.length) {
    let bestParStreak = 0
    let mostPars: NonNullable<WrappedData['holes']>['mostPars'] = null
    for (const r of rounds) {
      if (r.entryMode !== 'holes') continue
      let streak = 0
      let pars = 0
      r.scores.forEach((s, i) => {
        if (s == null) {
          streak = 0 // un trou non joué casse la série
          return
        }
        const d = s - r.parsSnapshot[i]
        if (d <= 0) bestParStreak = Math.max(bestParStreak, ++streak)
        else streak = 0
        if (d === 0) pars++
      })
      if (pars > 0 && (!mostPars || pars > mostPars.pars))
        mostPars = { roundId: r.id, date: r.date, courseName: r.courseNameSnapshot, pars }
    }
    holesData = {
      birdiesOrBetter: entries.filter((e) => e.score < e.par).length,
      pars: entries.filter((e) => e.score === e.par).length,
      bestParStreak,
      mostPars,
    }
  }

  /* Parcours */
  const rows = courseStats(rounds, courses)
  const happy = happyPlace(rows)
  const nemesis = nemesisCourse(rows)
  const cursed = nemesisHole(rounds, courses)
  const favorite = favoriteHole(rounds, courses)
  const coursesData = happy || nemesis || cursed ? { happy, nemesis, cursed, favorite } : null

  /* Rythme */
  let rhythm: WrappedData['rhythm'] = null
  if (rounds.length >= 2) {
    const month = mode(rounds.map((r) => Number(r.date.slice(5, 7))))
    const weekday = mode(rounds.map((r) => parseIsoDate(r.date).getDay()))
    let gap = 0
    for (let i = 1; i < rounds.length; i++) {
      const d = Math.round((parseIsoDate(rounds[i].date).getTime() - parseIsoDate(rounds[i - 1].date).getTime()) / 86_400_000)
      gap = Math.max(gap, d)
    }
    rhythm = {
      busiestMonth: month && month.count >= 2 ? { month: month.key, rounds: month.count } : null,
      longestGapDays: gap > 0 ? gap : null,
      topWeekday: weekday && weekday.count >= 2 ? weekday.key : null,
    }
    if (!rhythm.busiestMonth && !rhythm.longestGapDays && rhythm.topWeekday === null) rhythm = null
  }

  /* Badges (débloqués pendant la saison, calculés sur tout l'historique) */
  const badges = unlockedInSeason(evaluateBadges(done, courses), year)

  return { year, short, volume, score, holes: holesData, courses: coursesData, rhythm, badges }
}

/** Diapositives à afficher, dans l'ordre (celles sans données sont sautées). */
export function wrappedSlides(w: WrappedData): SlideId[] {
  if (w.short) return ['intro', 'volume', 'outro']
  const out: SlideId[] = ['intro', 'volume']
  if (w.score) out.push('score')
  if (w.holes) out.push('holes')
  if (w.courses) out.push('courses')
  if (w.rhythm) out.push('rhythm')
  if (w.badges.length) out.push('badges')
  out.push('outro')
  return out
}

/* ------------------------------------------------------------------ */
/* Carte d'Accueil                                                     */
/* ------------------------------------------------------------------ */

/** La date est-elle dans la fenêtre d'affichage (qui chevauche le Nouvel An) ? */
export function inWrappedWindow(now: Date, w = WRAPPED_CARD_WINDOW): boolean {
  const md = (now.getMonth() + 1) * 100 + now.getDate()
  const start = w.start.month * 100 + w.start.day
  const end = w.end.month * 100 + w.end.day
  return start <= end ? md >= start && md <= end : md >= start || md <= end
}

/**
 * Saison à mettre en avant sur l'Accueil : la plus récente avec ≥ 3 parties,
 * seulement pendant la fenêtre, et si elle n'a pas été masquée.
 */
export function wrappedCardSeason(rounds: Round[], now: Date, dismissed?: number | null): number | null {
  if (!inWrappedWindow(now)) return null
  const counts = new Map<number, number>()
  for (const r of complete(rounds)) counts.set(seasonOf(r.date), (counts.get(seasonOf(r.date)) ?? 0) + 1)
  const year = [...counts.entries()]
    .filter(([y, n]) => n > SHORT_SEASON_MAX && y <= now.getFullYear())
    .map(([y]) => y)
    .sort((a, b) => b - a)[0]
  if (year === undefined || year === dismissed) return null
  return year
}

/** Numéro de trou réel (utile à l'affichage). */
export { holeNumber }
