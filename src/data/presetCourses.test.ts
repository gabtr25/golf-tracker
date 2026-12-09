import { describe, expect, it } from 'vitest'
import { PRESET_COURSES } from './presetCourses'

/** Totaux attendus (entre parenthèses dans la demande). */
const EXPECTED: Record<string, number> = {
  'Golf Cap-Rouge': 72,
  "Golf Albatros (L'Ancienne-Lorette)": 69,
  'Club de golf de Lorette': 72,
  'Le Grand Portneuf – Bleu': 36,
  'Le Grand Portneuf – Vert': 36,
  'Le Grand Portneuf – Blanc': 36,
  'Golf Le Montmorency': 71,
  'Golf Sainte-Marie': 72,
  'Golf St-Georges': 72,
  'Golf de Lévis': 72,
  'Golf de la Faune': 72,
  'Golf Stoneham – Ouest': 72,
  'Golf Stoneham – Est': 71,
  'Golf Mont-Tourbillon': 70,
  'Golf Lac St-Joseph': 72,
  "Golf de l'Auberivière": 72,
}

describe('parcours préchargés', () => {
  it('16 parcours, identifiants et noms uniques', () => {
    expect(PRESET_COURSES).toHaveLength(16)
    expect(new Set(PRESET_COURSES.map((c) => c.id)).size).toBe(16)
    expect(new Set(PRESET_COURSES.map((c) => c.name)).size).toBe(16)
  })

  it('chaque parcours attendu est présent (et aucun autre)', () => {
    expect(PRESET_COURSES.map((c) => c.name).sort()).toEqual(Object.keys(EXPECTED).sort())
  })

  it('Grand Portneuf : trois parcours de 9 trous, sans note ; Stoneham Est sans note', () => {
    const portneuf = PRESET_COURSES.filter((c) => c.name.startsWith('Le Grand Portneuf'))
    expect(portneuf.map((c) => c.holeCount)).toEqual([9, 9, 9])
    expect(portneuf.every((c) => !c.notes)).toBe(true)
    expect(PRESET_COURSES.find((c) => c.name === 'Golf Stoneham – Est')?.notes).toBeUndefined()
  })

  it.each(PRESET_COURSES.map((c) => [c.name, c] as const))('%s : une normale par trou, bon total', (name, c) => {
    expect([9, 18]).toContain(c.holeCount)
    expect(c.pars).toHaveLength(c.holeCount)
    expect(c.pars.every((p) => p >= 3 && p <= 6)).toBe(true)
    expect(c.pars.reduce((a, b) => a + b, 0)).toBe(EXPECTED[name])
  })
})
