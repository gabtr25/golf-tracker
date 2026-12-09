import { afterEach, describe, expect, it, vi } from 'vitest'
import { buildDemoData, DEMO_TEST_ANCHOR, lastDemoSeason } from './demo'
import { roundTotal } from '../lib/scoring'

afterEach(() => vi.useRealTimers())

describe('données de démo : déterminisme', () => {
  it('empreinte figée : mêmes totaux partout (horloge, fuseau, version de Node)', () => {
    // Si ce test casse en CI seulement, la génération dépend de l'environnement : à corriger dans demo.ts.
    const totals = buildDemoData({ anchor: DEMO_TEST_ANCHOR }).rounds.map((r) => roundTotal(r) ?? 0)
    expect(totals.join(',')).toBe(
      '101,90,98,87,94,48,100,98,67,101,99,97,94,47,99,93,95,91,96,77,47,93,95,91,86,94,99,45,96,88,57,88,97,42,90,94,89,99,50,92,88,89',
    )
  })

  it("l'horloge du système n'a aucun effet", () => {
    const a = buildDemoData({ anchor: DEMO_TEST_ANCHOR })
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2031-02-28T23:59:00Z'))
    const b = buildDemoData({ anchor: DEMO_TEST_ANCHOR })
    expect(b).toEqual(a)
  })

  it("les saisons viennent de la date d'ancrage", () => {
    expect(lastDemoSeason('2026-12-08')).toBe(2026)
    expect(lastDemoSeason('2026-10-15')).toBe(2026)
    expect(lastDemoSeason('2026-10-14')).toBe(2025)
    expect(lastDemoSeason('2027-03-01')).toBe(2026)
    const years = (anchor: string) => [...new Set(buildDemoData({ anchor }).rounds.map((r) => r.date.slice(0, 4)))]
    expect(years('2026-12-08')).toEqual(['2025', '2026'])
    expect(years('2030-11-01')).toEqual(['2029', '2030'])
    // Au printemps, aucune partie dans le futur
    const spring = buildDemoData({ anchor: '2027-04-01' })
    expect(spring.rounds.every((r) => r.date < '2027-04-01')).toBe(true)
  })

  it('même graine, autre ancrage : mêmes scores, années décalées', () => {
    const a = buildDemoData({ anchor: '2026-12-08' }).rounds
    const b = buildDemoData({ anchor: '2030-12-08' }).rounds
    expect(b.map((r) => r.scores)).toEqual(a.map((r) => r.scores))
    expect(b[0].date.slice(5)).toBe(a[0].date.slice(5))
  })
})
