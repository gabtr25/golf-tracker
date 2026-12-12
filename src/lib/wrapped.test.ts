import { describe, expect, it } from 'vitest'
import type { Course, Round } from '../data/db'
import { buildDemoData, DEMO_TEST_ANCHOR } from '../data/demo'
import { buildWrapped, inWrappedWindow, wrappedCardSeason, wrappedSeasons, wrappedSlides } from './wrapped'

const P18 = [4, 4, 3, 5, 4, 4, 3, 4, 5, 4, 3, 4, 5, 4, 4, 3, 4, 5]
const P9 = [4, 3, 4, 5, 3, 4, 4, 3, 5]
const A: Course = { id: 'A', name: 'Alpha', holeCount: 18, pars: P18, createdAt: '', archived: false }
const N: Course = { id: 'N', name: 'Neuf', holeCount: 9, pars: P9, createdAt: '', archived: false }
const COURSES = [A, N]

let seq = 0
function card(date: string, over: number | number[], extra: Partial<Round> = {}, course: Course = A): Round {
  const pars = course.pars
  const o = (i: number) => (Array.isArray(over) ? over[i] : over)
  return {
    id: `w${seq++}`,
    courseId: course.id,
    courseNameSnapshot: course.name,
    date,
    holesPlayed: course.holeCount === 18 ? '18' : '9',
    parsSnapshot: pars,
    entryMode: 'holes',
    scores: pars.map((p, i) => p + o(i)),
    shortened: false,
    status: 'complete',
    createdAt: `${date}T12:00:00Z`,
    updatedAt: `${date}T12:00:00Z`,
    partners: ['Louise'],
    ...extra,
  }
}
const total = (date: string, score: number) => card(date, 0, { entryMode: 'total', scores: [], totalScore: score })

describe('buildWrapped', () => {
  it('saison vide : volume à zéro, rien ne plante', () => {
    const w = buildWrapped([], COURSES, 2026)
    expect(w.volume).toEqual({ rounds: 0, holes: 0, strokes: 0, km: 0 })
    expect(w.score).toBeNull()
    expect(w.holes).toBeNull()
    expect(w.rhythm).toBeNull()
    expect(wrappedSlides(w)).toEqual(['intro', 'volume', 'outro'])
  })

  it('volume : trous joués (écourtées comprises), coups, km arrondis', () => {
    const short = card('2026-06-10', 1, { shortened: true, scores: [...P18.slice(0, 9).map((p) => p + 1), ...Array(9).fill(null)] })
    const rs = [card('2026-06-01', 1), card('2026-06-05', 0, {}, N), short, total('2025-06-01', 95)]
    const w = buildWrapped(rs, COURSES, 2026)
    expect(w.volume.rounds).toBe(3)
    expect(w.volume.holes).toBe(36)
    expect(w.volume.strokes).toBe(90 + 35 + 45)
    expect(w.volume.km).toBe(Math.round(36 * 0.45))
  })

  it('score : moyenne, record et comparaison avec la saison précédente', () => {
    const rs = [total('2025-06-01', 96), total('2025-07-01', 98), total('2026-06-01', 93), total('2026-07-01', 94), total('2026-08-01', 92)]
    const w = buildWrapped(rs, COURSES, 2026)
    expect(w.score).toMatchObject({ avg18: 93, best18: 92, prevYear: 2025, prevAvg18: 97, delta: -4 })
    expect(w.short).toBe(false)
    expect(buildWrapped(rs, COURSES, 2025).score?.delta).toBeNull()
  })

  it('score : saute une saison précédente sans 18 trous', () => {
    const rs = [total('2024-06-01', 100), card('2025-06-01', 0, {}, N), total('2026-06-01', 95), total('2026-06-02', 95), total('2026-06-03', 95)]
    expect(buildWrapped(rs, COURSES, 2026).score).toMatchObject({ prevYear: 2024, delta: -5 })
  })

  it('trous : oiselets, normales, meilleure série, partie la plus solide', () => {
    const r1 = card('2026-06-01', [-1, 0, 0, 0, 1, ...Array(13).fill(1)]) // série de 4, 3 normales
    const r2 = card('2026-06-08', [1, 0, 0, 0, 0, 0, 1, ...Array(11).fill(2)]) // 5 normales, série 5
    const w = buildWrapped([r1, r2, total('2026-06-15', 90)], COURSES, 2026)
    expect(w.holes).toEqual({
      birdiesOrBetter: 1,
      pars: 8,
      bestParStreak: 5,
      mostPars: { roundId: r2.id, date: '2026-06-08', courseName: 'Alpha', pars: 5 },
    })
  })

  it('trous : un trou non joué casse la série', () => {
    const r = card('2026-06-01', 0, { shortened: true, scores: [4, 4, null, 5, 4, ...Array(13).fill(null)] })
    expect(buildWrapped([r], COURSES, 2026).holes?.bestParStreak).toBe(2)
  })

  it('rythme : mois le plus actif, plus longue pause, jour préféré', () => {
    // 2026-06-06 et 2026-06-13 = samedis ; 2026-08-20 = jeudi
    const rs = [total('2026-06-06', 95), total('2026-06-13', 95), total('2026-08-20', 95)]
    const w = buildWrapped(rs, COURSES, 2026)
    expect(w.rhythm).toEqual({ busiestMonth: { month: 6, rounds: 2 }, longestGapDays: 68, topWeekday: 6 })
  })

  it('saison courte (< 3 parties) : 3 diapositives', () => {
    const w = buildWrapped([total('2026-06-06', 95), total('2026-06-13', 93)], COURSES, 2026)
    expect(w.short).toBe(true)
    expect(wrappedSlides(w)).toEqual(['intro', 'volume', 'outro'])
  })

  it('badges de la saison seulement', () => {
    const rs = [total('2025-06-01', 99), total('2026-06-01', 89), total('2026-06-02', 98), total('2026-06-03', 97)]
    const ids = buildWrapped(rs, COURSES, 2026).badges.map((b) => b.id)
    expect(ids).toContain('sous-90')
    expect(ids).not.toContain('premiere-carte')
  })

  it('jamais de partenaires dans les données', () => {
    const { rounds, courses } = buildDemoData({ anchor: DEMO_TEST_ANCHOR })
    for (const y of wrappedSeasons(rounds)) {
      expect(JSON.stringify(buildWrapped(rounds, courses, y))).not.toMatch(/Louise|Denise|Jacques|Francine|Michel|Sylvie|partner/i)
    }
  })

  it('données de démo : toutes les diapositives de 2026', () => {
    const { rounds, courses } = buildDemoData({ anchor: DEMO_TEST_ANCHOR })
    expect(wrappedSeasons(rounds)).toEqual([2026, 2025])
    const w = buildWrapped(rounds, courses, 2026)
    expect(wrappedSlides(w)).toEqual(['intro', 'volume', 'score', 'holes', 'courses', 'rhythm', 'badges', 'outro'])
    // Trou fétiche de la saison : qualifié (≥ 3 essais) et différent du trou maudit
    expect(w.courses?.favorite).not.toBeNull()
    expect(w.courses?.favorite).not.toEqual(w.courses?.cursed)
    expect(w.courses!.favorite!.avgVsPar).toBeLessThan(w.courses!.cursed!.avgVsPar)
    expect(w.score!.delta!).toBeLessThan(0)
    expect(JSON.stringify(w)).not.toMatch(/NaN|null,"best18":null/)
  })
})

describe('carte d’Accueil', () => {
  const d = (s: string) => new Date(`${s}T12:00:00`)

  it('fenêtre du 30 octobre au 30 avril (chevauche le Nouvel An)', () => {
    expect(inWrappedWindow(d('2026-10-29'))).toBe(false)
    expect(inWrappedWindow(d('2026-10-30'))).toBe(true)
    expect(inWrappedWindow(d('2026-12-25'))).toBe(true)
    expect(inWrappedWindow(d('2027-01-15'))).toBe(true)
    expect(inWrappedWindow(d('2027-04-30'))).toBe(true)
    expect(inWrappedWindow(d('2027-05-01'))).toBe(false)
    expect(inWrappedWindow(d('2026-07-01'))).toBe(false)
  })

  it('saison la plus récente avec ≥ 3 parties, masquable', () => {
    const rs = [1, 2, 3].map((i) => total(`2025-06-0${i}`, 95)).concat([total('2026-06-01', 95), total('2026-06-02', 95)])
    expect(wrappedCardSeason(rs, d('2026-12-01'))).toBe(2025) // 2026 n'a que 2 parties
    rs.push(total('2026-06-03', 95))
    expect(wrappedCardSeason(rs, d('2026-12-01'))).toBe(2026)
    expect(wrappedCardSeason(rs, d('2027-02-01'))).toBe(2026)
    expect(wrappedCardSeason(rs, d('2026-12-01'), 2026)).toBeNull()
    expect(wrappedCardSeason(rs, d('2026-08-01'))).toBeNull()
    expect(wrappedCardSeason([], d('2026-12-01'))).toBeNull()
  })
})
