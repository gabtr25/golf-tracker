/**
 * Statistiques — fonctions pures. Chacune reçoit une liste de parties déjà
 * filtrée (saison, parcours) et respecte isEligibleForAverages / isEligibleForHoleStats.
 * Aucune ne renvoie NaN : une valeur impossible à calculer vaut null.
 */
import type { Course, Round } from '../data/db'
import {
  classifyHole,
  holeNumber,
  holesEntered,
  is18,
  isEligibleForAverages,
  isEligibleForHoleStats,
  roundTotal,
  vsPar,
  type HoleResult,
} from './scoring'
import { seasonOf } from './format'

/* ------------------------------------------------------------------ */
/* Utilitaires                                                         */
/* ------------------------------------------------------------------ */

const complete = (rounds: Round[]) => rounds.filter((r) => r.status === 'complete')

/** Moyenne, ou null si la liste est vide. */
export function mean(xs: number[]): number | null {
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null
}

const minOrNull = (xs: number[]) => (xs.length ? Math.min(...xs) : null)

const byDateAsc = (a: Round, b: Round) =>
  a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt)

/** Parties de 18 trous qui comptent dans les moyennes. */
const eligible18 = (rounds: Round[]) => complete(rounds).filter((r) => is18(r) && isEligibleForAverages(r))
/** Parties de 9 trous (9, aller ou retour) qui comptent dans les moyennes. */
const eligible9 = (rounds: Round[]) => complete(rounds).filter((r) => !is18(r) && isEligibleForAverages(r))

const totals = (rounds: Round[]) =>
  rounds.map((r) => roundTotal(r)).filter((n): n is number => n !== null)

export interface HoleEntry {
  courseId: string
  /** Numéro réel du trou (1–18). */
  hole: number
  par: number
  score: number
  putts: number | null
}

/** Tous les trous joués des parties admissibles aux stats par trou. */
export function holeEntries(rounds: Round[]): HoleEntry[] {
  const out: HoleEntry[] = []
  for (const r of complete(rounds)) {
    if (!isEligibleForHoleStats(r)) continue
    r.scores.forEach((s, i) => {
      if (s === null || s === undefined) return
      out.push({
        courseId: r.courseId,
        hole: holeNumber(r.holesPlayed, i),
        par: r.parsSnapshot[i],
        score: s,
        putts: r.putts?.[i] ?? null,
      })
    })
  }
  return out
}

/** Nombre de trous réellement joués dans une partie. */
export function holesPlayedIn(r: Round): number {
  return r.entryMode === 'holes' ? holesEntered(r.scores) : r.parsSnapshot.length
}

/* ------------------------------------------------------------------ */
/* Indicateurs clés                                                    */
/* ------------------------------------------------------------------ */

export interface Kpis {
  roundsPlayed: number
  holesPlayed: number
  avg18: number | null
  best18: number | null
  avg9: number | null
  best9: number | null
  /** Écart au par moyen des parties de 18 trous admissibles. */
  avgVsParPerRound: number | null
  /** Putts par partie de 18 trous (données de putts complètes seulement). */
  avgPutts18: number | null
  /** Nombre de parties de 9 trous admissibles (pour masquer les cartes 9 trous). */
  rounds9: number
}

/** Total des putts si la partie a des données de putts complètes, sinon null. */
export function fullPutts(r: Round): number | null {
  if (r.entryMode === 'total') return r.totalPutts ?? null
  if (!r.putts || r.putts.length !== r.scores.length) return null
  if (r.putts.some((p) => p === null)) return null
  return (r.putts as number[]).reduce((a, b) => a + b, 0)
}

export function kpis(rounds: Round[]): Kpis {
  const done = complete(rounds)
  const r18 = eligible18(rounds)
  const r9 = eligible9(rounds)
  const t18 = totals(r18)
  const t9 = totals(r9)
  return {
    roundsPlayed: done.length,
    holesPlayed: done.reduce((a, r) => a + holesPlayedIn(r), 0),
    avg18: mean(t18),
    best18: minOrNull(t18),
    avg9: mean(t9),
    best9: minOrNull(t9),
    avgVsParPerRound: mean(r18.map((r) => vsPar(r)).filter((n): n is number => n !== null)),
    avgPutts18: mean(r18.map(fullPutts).filter((n): n is number => n !== null)),
    rounds9: r9.length,
  }
}

/* ------------------------------------------------------------------ */
/* Évolution et saisons                                                */
/* ------------------------------------------------------------------ */

export interface ScorePoint {
  id: string
  date: string
  score: number
  vsPar: number
  courseName: string
  /** Moyenne mobile des 5 dernières parties (ou moins au début). */
  rolling: number
}

export const ROLLING_WINDOW = 5

export function scoreSeries(rounds: Round[]): ScorePoint[] {
  const pts = eligible18(rounds)
    .sort(byDateAsc)
    .map((r) => ({ r, score: roundTotal(r)!, d: vsPar(r)! }))
  return pts.map((p, i) => {
    const window = pts.slice(Math.max(0, i - ROLLING_WINDOW + 1), i + 1)
    return {
      id: p.r.id,
      date: p.r.date,
      score: p.score,
      vsPar: p.d,
      courseName: p.r.courseNameSnapshot,
      rolling: Math.round((window.reduce((a, w) => a + w.score, 0) / window.length) * 10) / 10,
    }
  })
}

export interface SeasonRow {
  year: number
  rounds: number
  avg18: number | null
  best18: number | null
  avgVsPar: number | null
}

export function seasonComparison(rounds: Round[]): SeasonRow[] {
  return seasons(rounds)
    .sort((a, b) => a - b)
    .map((year) => {
      const inYear = rounds.filter((r) => seasonOf(r.date) === year)
      const k = kpis(inYear)
      return { year, rounds: k.roundsPlayed, avg18: k.avg18, best18: k.best18, avgVsPar: k.avgVsParPerRound }
    })
}

/* ------------------------------------------------------------------ */
/* Statistiques par trou                                               */
/* ------------------------------------------------------------------ */

export const RESULT_ORDER: HoleResult[] = ['eagle', 'birdie', 'par', 'bogey', 'double']

export interface Distribution {
  total: number
  counts: Record<HoleResult, number>
  /** Pourcentages (0–100). Tous à 0 si aucun trou. */
  pct: Record<HoleResult, number>
}

export function holeResultDistribution(rounds: Round[]): Distribution {
  const counts: Record<HoleResult, number> = { eagle: 0, birdie: 0, par: 0, bogey: 0, double: 0 }
  const entries = holeEntries(rounds)
  for (const e of entries) counts[classifyHole(e.score, e.par)]++
  const total = entries.length
  const pct = Object.fromEntries(
    RESULT_ORDER.map((k) => [k, total ? (counts[k] / total) * 100 : 0]),
  ) as Record<HoleResult, number>
  return { total, counts, pct }
}

export interface ParTypeRow {
  /** 3, 4 ou 5 (les rares par 6 sont regroupés avec les par 5). */
  par: 3 | 4 | 5
  holes: number
  avgScore: number | null
  avgVsPar: number | null
}

export function byParType(rounds: Round[]): ParTypeRow[] {
  const entries = holeEntries(rounds)
  return ([3, 4, 5] as const).map((par) => {
    const hs = entries.filter((e) => (par === 5 ? e.par >= 5 : e.par === par))
    return {
      par,
      holes: hs.length,
      avgScore: mean(hs.map((e) => e.score)),
      avgVsPar: mean(hs.map((e) => e.score - e.par)),
    }
  })
}

export interface HalfStats {
  holes: number
  avgVsPar: number | null
}

/** Écart au par moyen par trou : aller (1–9) contre retour (10–18). */
export function frontVsBack(rounds: Round[]): { aller: HalfStats; retour: HalfStats } {
  const entries = holeEntries(rounds)
  const half = (front: boolean): HalfStats => {
    const hs = entries.filter((e) => (e.hole <= 9) === front)
    return { holes: hs.length, avgVsPar: mean(hs.map((e) => e.score - e.par)) }
  }
  return { aller: half(true), retour: half(false) }
}

export interface PuttingStats {
  holes: number
  avgPerHole: number | null
  /** 0–100, null si aucune donnée. */
  onePuttPct: number | null
  threePuttPlus: number
}

export function putting(rounds: Round[]): PuttingStats {
  const ps = holeEntries(rounds)
    .map((e) => e.putts)
    .filter((p): p is number => p !== null)
  return {
    holes: ps.length,
    avgPerHole: mean(ps),
    onePuttPct: ps.length ? (ps.filter((p) => p === 1).length / ps.length) * 100 : null,
    threePuttPlus: ps.filter((p) => p >= 3).length,
  }
}

/* ------------------------------------------------------------------ */
/* Parcours                                                            */
/* ------------------------------------------------------------------ */

export interface CourseStatsRow {
  courseId: string
  name: string
  holeCount: 9 | 18
  archived: boolean
  rounds: number
  /** Moyenne des parties complètes sur la longueur du parcours (18 ou 9). */
  avg: number | null
  best: number | null
  /** Écart au par moyen par trou joué (toutes les parties où il est connu). */
  avgVsParPerHole: number | null
  lastPlayed: string
}

/** Somme des écarts au par et nombre de trous connus pour une partie. */
function vsParHoles(r: Round): { diff: number; holes: number } | null {
  if (r.entryMode === 'holes') {
    let diff = 0
    let holes = 0
    r.scores.forEach((s, i) => {
      if (s === null || s === undefined) return
      diff += s - r.parsSnapshot[i]
      holes++
    })
    return holes ? { diff, holes } : null
  }
  if (r.shortened || r.totalScore === undefined) return null
  return { diff: r.totalScore - r.parsSnapshot.reduce((a, b) => a + b, 0), holes: r.parsSnapshot.length }
}

export function courseStats(rounds: Round[], courses: Course[]): CourseStatsRow[] {
  const done = complete(rounds)
  const rows: CourseStatsRow[] = []
  for (const c of courses) {
    const rs = done.filter((r) => r.courseId === c.id)
    if (!rs.length) continue
    const fullLength = rs.filter(
      (r) => isEligibleForAverages(r) && (c.holeCount === 18 ? is18(r) : !is18(r)),
    )
    const t = totals(fullLength)
    const parts = rs.map(vsParHoles).filter((x): x is { diff: number; holes: number } => x !== null)
    const holes = parts.reduce((a, p) => a + p.holes, 0)
    rows.push({
      courseId: c.id,
      name: c.name,
      holeCount: c.holeCount,
      archived: c.archived,
      rounds: rs.length,
      avg: mean(t),
      best: minOrNull(t),
      avgVsParPerHole: holes ? parts.reduce((a, p) => a + p.diff, 0) / holes : null,
      lastPlayed: rs.reduce((m, r) => (r.date > m ? r.date : m), rs[0].date),
    })
  }
  return rows.sort((a, b) => b.rounds - a.rounds || a.name.localeCompare(b.name, 'fr-CA'))
}

export interface CourseHoleRow {
  hole: number
  par: number
  attempts: number
  avgScore: number | null
  avgVsPar: number | null
  best: number | null
}

/** Statistiques trou par trou d'un parcours (cartes de pointage seulement). */
export function courseHoleStats(rounds: Round[], course: Course): CourseHoleRow[] {
  const entries = holeEntries(rounds.filter((r) => r.courseId === course.id))
  return course.pars.map((par, i) => {
    const hs = entries.filter((e) => e.hole === i + 1)
    return {
      hole: i + 1,
      par,
      attempts: hs.length,
      avgScore: mean(hs.map((e) => e.score)),
      avgVsPar: mean(hs.map((e) => e.score - e.par)),
      best: minOrNull(hs.map((e) => e.score)),
    }
  })
}

export const MIN_ROUNDS_FOR_COURSE_BADGE = 3
export const MIN_ATTEMPTS_FOR_HOLE = 3

/** Parcours qualifiés (≥ 3 parties) — au moins deux pour pouvoir comparer. */
function qualifiedCourses(rows: CourseStatsRow[]) {
  const q = rows.filter((r) => r.rounds >= MIN_ROUNDS_FOR_COURSE_BADGE && r.avgVsParPerHole !== null)
  return q.length >= 2 ? q : []
}

/** « Coin de paradis » : le parcours où l'on joue le mieux par rapport au par. */
export function happyPlace(rows: CourseStatsRow[]): CourseStatsRow | null {
  const q = qualifiedCourses(rows)
  return q.length ? q.reduce((a, b) => (b.avgVsParPerHole! < a.avgVsParPerHole! ? b : a)) : null
}

/** « Némésis » : le parcours le plus difficile par rapport au par. */
export function nemesisCourse(rows: CourseStatsRow[]): CourseStatsRow | null {
  const q = qualifiedCourses(rows)
  return q.length ? q.reduce((a, b) => (b.avgVsParPerHole! > a.avgVsParPerHole! ? b : a)) : null
}

export interface NemesisHole {
  courseId: string
  courseName: string
  hole: number
  avgScore: number
  par: number
  avgVsPar: number
}

/** Le trou le plus coûteux (écart au par moyen), tous parcours confondus, ≥ 3 essais. */
export function nemesisHole(rounds: Round[], courses: Course[]): NemesisHole | null {
  let worst: NemesisHole | null = null
  for (const c of courses) {
    for (const h of courseHoleStats(rounds, c)) {
      if (h.attempts < MIN_ATTEMPTS_FOR_HOLE || h.avgVsPar === null || h.avgScore === null) continue
      if (!worst || h.avgVsPar > worst.avgVsPar)
        worst = { courseId: c.id, courseName: c.name, hole: h.hole, avgScore: h.avgScore, par: h.par, avgVsPar: h.avgVsPar }
    }
  }
  return worst
}

/* ------------------------------------------------------------------ */
/* Accueil, filtres, saisie                                            */
/* ------------------------------------------------------------------ */

export interface SeasonKpis {
  rounds: number
  /** Moyenne des parties de 18 trous complètes (non écourtées). */
  average: number | null
  best: number | null
}

export function seasonKpis(rounds: Round[], year: number): SeasonKpis {
  const k = kpis(rounds.filter((r) => seasonOf(r.date) === year))
  return { rounds: k.roundsPlayed, average: k.avg18, best: k.best18 }
}

/** Saisons présentes dans les données, la plus récente d'abord. */
export function seasons(rounds: Round[]): number[] {
  return [...new Set(rounds.map((r) => seasonOf(r.date)))].sort((a, b) => b - a)
}

/** Année affichée par défaut : l'année en cours si elle a des parties, sinon la plus récente. */
export function defaultSeason(rounds: Round[], now = new Date()): number {
  const y = now.getFullYear()
  return rounds.some((r) => seasonOf(r.date) === y) ? y : (seasons(rounds)[0] ?? y)
}

/** Noms de partenaires déjà utilisés, du plus fréquent au moins fréquent. */
export function knownPartners(rounds: Round[]): string[] {
  const counts = new Map<string, number>()
  for (const r of rounds) for (const p of r.partners ?? []) counts.set(p, (counts.get(p) ?? 0) + 1)
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'fr-CA'))
    .map(([name]) => name)
}

/** Identifiants de parcours triés du plus récemment joué au moins récent. */
export function coursesByRecentUse(rounds: Round[]): string[] {
  const seen: string[] = []
  const sorted = [...rounds].sort((a, b) => b.date.localeCompare(a.date))
  for (const r of sorted) if (!seen.includes(r.courseId)) seen.push(r.courseId)
  return seen
}
