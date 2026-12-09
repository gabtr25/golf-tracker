import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { validateBackup } from './backup'
import { buildDemoData, DEMO_TEST_ANCHOR } from './demo'
import { GolfDB } from './db'
import { CourseInUseError, DexieRepository } from './repository'
import { isEligibleForAverages, roundTotal, is18 } from '../lib/scoring'
import { seasonKpis, coursesByRecentUse, knownPartners } from '../lib/stats'

describe('données de démo', () => {
  const demo = buildDemoData({ anchor: DEMO_TEST_ANCHOR })

  it('4 parcours (9 et 18 trous) et environ 40 parties sur deux saisons', () => {
    expect(demo.courses).toHaveLength(4)
    expect(new Set(demo.courses.map((c) => c.holeCount))).toEqual(new Set([9, 18]))
    expect(demo.rounds.length).toBeGreaterThanOrEqual(38)
    expect(new Set(demo.rounds.map((r) => r.date.slice(0, 4))).size).toBe(2)
  })

  it('contient des parties total seulement, écourtées et de 9 trous', () => {
    expect(demo.rounds.filter((r) => r.entryMode === 'total')).toHaveLength(4)
    expect(demo.rounds.filter((r) => r.shortened)).toHaveLength(3)
    expect(demo.rounds.filter((r) => r.holesPlayed !== '18')).toHaveLength(6)
  })

  it('cibles : moyenne ~94, record ~86, amélioration de 3–4 coups', () => {
    const totals = (year?: string) =>
      demo.rounds
        .filter((r) => (!year || r.date.startsWith(year)) && is18(r) && isEligibleForAverages(r))
        .map((r) => roundTotal(r)!)
    const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length
    expect(Math.abs(avg(totals()) - 94)).toBeLessThan(0.6)
    expect(Math.min(...totals('2026'))).toBeGreaterThanOrEqual(85)
    expect(Math.min(...totals('2026'))).toBeLessThanOrEqual(87)
    const gain = avg(totals('2025')) - avg(totals('2026'))
    expect(gain).toBeGreaterThan(3)
    expect(gain).toBeLessThan(4)
  })

  it('moyenne réaliste autour de 95 et amélioration', () => {
    const avg = (year: string) => {
      const t = demo.rounds
        .filter((r) => r.date.startsWith(year) && is18(r) && isEligibleForAverages(r))
        .map((r) => roundTotal(r)!)
      return t.reduce((a, b) => a + b, 0) / t.length
    }
    expect(avg('2025')).toBeGreaterThan(88)
    expect(avg('2025')).toBeLessThan(104)
    expect(avg('2026')).toBeLessThan(avg('2025'))
  })

  it('passe la validation de sauvegarde', () => {
    const res = validateBackup({ app: 'golf-tracker', version: 1, exportedAt: '', ...demo })
    expect(res.ok).toBe(true)
  })
})

describe('validateBackup', () => {
  it('refuse un fichier étranger ou mal formé', () => {
    expect(validateBackup(null).ok).toBe(false)
    expect(validateBackup({ app: 'autre' }).ok).toBe(false)
    expect(validateBackup({ app: 'golf-tracker', version: 99, courses: [], rounds: [] }).ok).toBe(false)
    expect(validateBackup({ app: 'golf-tracker', version: 1, courses: {} }).ok).toBe(false)
    const bad = validateBackup({
      app: 'golf-tracker',
      version: 1,
      courses: [{ id: 'a', name: 'X', holeCount: 18, pars: [4, 4], createdAt: '', archived: false }],
      rounds: [],
    })
    expect(bad.ok).toBe(false)
    if (!bad.ok) expect(bad.error).toContain('pars')
  })

  it('accepte une sauvegarde vide', () => {
    expect(validateBackup({ app: 'golf-tracker', version: 1, courses: [], rounds: [] }).ok).toBe(true)
  })
})

describe('DexieRepository', () => {
  it('parcours, parties, brouillon, export/import', async () => {
    const repo = new DexieRepository(new GolfDB(`test-${Math.random()}`))
    let changes = 0
    repo.subscribe(() => changes++)

    const c = await repo.saveCourse({ name: 'Test', holeCount: 9, pars: Array(9).fill(4) })
    expect(c.id).toBeTruthy()
    expect(c.archived).toBe(false)

    const r = await repo.saveRound({
      courseId: c.id,
      courseNameSnapshot: c.name,
      date: '2026-06-01',
      holesPlayed: '9',
      parsSnapshot: c.pars,
      entryMode: 'holes',
      scores: Array(9).fill(5),
      shortened: false,
      status: 'complete',
    })
    expect((await repo.listRounds())[0].id).toBe(r.id)
    expect(await repo.countRoundsByCourse()).toEqual({ [c.id]: 1 })

    await expect(repo.deleteCourse(c.id)).rejects.toBeInstanceOf(CourseInUseError)
    await repo.setCourseArchived(c.id, true)
    expect(await repo.listCourses()).toHaveLength(0)
    expect(await repo.listCourses({ includeArchived: true })).toHaveLength(1)

    await repo.saveDraft({
      courseId: c.id,
      date: '2026-06-02',
      holesPlayed: '9',
      parsSnapshot: c.pars,
      entryMode: 'holes',
      scores: [],
      putts: [],
      showPutts: false,
      totalScore: null,
      totalPutts: null,
      partners: [],
      notes: '',
      updatedAt: '',
    })
    expect((await repo.getDraft())?.date).toBe('2026-06-02')
    await repo.clearDraft()
    expect(await repo.getDraft()).toBeNull()

    const backup = await repo.exportAll()
    expect(backup.rounds).toHaveLength(1)

    const demo = buildDemoData({ anchor: DEMO_TEST_ANCHOR })
    await repo.replaceAll(demo)
    expect(await repo.listRounds()).toHaveLength(demo.rounds.length)
    expect(changes).toBeGreaterThan(5)
  })
})

describe('stats', () => {
  const { rounds } = buildDemoData({ anchor: DEMO_TEST_ANCHOR })
  it('KPI de saison calculés à partir des données', () => {
    const k = seasonKpis(rounds, 2026)
    expect(k.rounds).toBe(rounds.filter((r) => r.date.startsWith('2026')).length)
    expect(k.average).not.toBeNull()
    expect(k.best).toBeLessThanOrEqual(k.average!)
    expect(seasonKpis(rounds, 1999)).toEqual({ rounds: 0, average: null, best: null })
  })
  it('partenaires et parcours récents', () => {
    expect(knownPartners(rounds).length).toBeGreaterThan(2)
    expect(coursesByRecentUse(rounds).length).toBe(4)
  })
})
