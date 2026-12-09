import type { Round } from '../data/db'
import { is18, isEligibleForAverages, roundTotal } from './scoring'
import { seasonOf } from './format'

export interface SeasonKpis {
  rounds: number
  /** Moyenne des parties de 18 trous complètes (non écourtées). */
  average: number | null
  best: number | null
}

export function seasonKpis(rounds: Round[], year: number): SeasonKpis {
  const season = rounds.filter((r) => r.status === 'complete' && seasonOf(r.date) === year)
  const totals = season
    .filter((r) => is18(r) && isEligibleForAverages(r))
    .map((r) => roundTotal(r))
    .filter((n): n is number => n !== null)
  return {
    rounds: season.length,
    average: totals.length ? totals.reduce((a, b) => a + b, 0) / totals.length : null,
    best: totals.length ? Math.min(...totals) : null,
  }
}

/** Saisons présentes dans les données, la plus récente d'abord. */
export function seasons(rounds: Round[]): number[] {
  return [...new Set(rounds.map((r) => seasonOf(r.date)))].sort((a, b) => b - a)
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
