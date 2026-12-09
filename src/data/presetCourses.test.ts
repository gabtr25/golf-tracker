import { describe, expect, it } from 'vitest'
import { PRESET_COURSES } from './presetCourses'

/** Totaux attendus (entre parenthèses dans la demande). */
const EXPECTED: Record<string, number> = {
  'Golf Cap-Rouge': 72,
  "Golf Albatros (L'Ancienne-Lorette)": 67,
  'Club de golf de Lorette': 72,
  'Le Grand Portneuf – Blanc-Bleu': 72,
  'Le Grand Portneuf – Bleu-Vert': 72,
  'Le Grand Portneuf – Vert-Blanc': 72,
  'Golf Le Montmorency': 71,
  'Golf Sainte-Marie': 72,
  'Golf St-Georges': 72,
  'Golf de Lévis': 72,
  'Golf de la Faune': 72,
  'Golf Stoneham – Ouest': 72,
  'Golf Stoneham – Est': 70,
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

  it.each(PRESET_COURSES.map((c) => [c.name, c] as const))('%s : 18 normales, bon total', (name, c) => {
    expect(c.holeCount).toBe(18)
    expect(c.pars).toHaveLength(18)
    expect(c.pars.every((p) => p >= 3 && p <= 6)).toBe(true)
    expect(c.pars.reduce((a, b) => a + b, 0)).toBe(EXPECTED[name])
  })
})
