import { describe, expect, it } from 'vitest'
import {
  classifyHole,
  formatVsPar,
  holeNumber,
  holesEntered,
  isEligibleForAverages,
  isEligibleForHoleStats,
  parsForHoles,
  roundPar,
  roundTotal,
  subtotals,
  vsPar,
  type ScoredRound,
} from './scoring'

const PARS18 = [4, 4, 3, 5, 4, 4, 3, 4, 5, 4, 3, 4, 5, 4, 4, 3, 4, 5] // 72
const PARS9 = [4, 3, 5, 4, 4, 3, 4, 5, 4] // 36

const fullCard: ScoredRound = {
  entryMode: 'holes',
  holesPlayed: '18',
  parsSnapshot: PARS18,
  // 5,5,4,6,5,5,4,5,6 = 45 | 5,4,5,6,5,5,4,5,6 = 45
  scores: [5, 5, 4, 6, 5, 5, 4, 5, 6, 5, 4, 5, 6, 5, 5, 4, 5, 6],
  shortened: false,
  status: 'complete',
}

const totalOnly: ScoredRound = {
  entryMode: 'total',
  holesPlayed: '18',
  parsSnapshot: PARS18,
  scores: [],
  totalScore: 97,
  shortened: false,
  status: 'complete',
}

const shortened: ScoredRound = {
  entryMode: 'holes',
  holesPlayed: '18',
  parsSnapshot: PARS18,
  // 12 trous joués, 6 non joués
  scores: [5, 5, 4, 6, 5, 5, 4, 5, 6, 5, 4, 5, null, null, null, null, null, null],
  shortened: true,
  status: 'complete',
}

const nineHole: ScoredRound = {
  entryMode: 'holes',
  holesPlayed: '9',
  parsSnapshot: PARS9,
  scores: [5, 3, 6, 5, 4, 4, 5, 6, 5], // 43
  shortened: false,
  status: 'complete',
}

describe('roundTotal / roundPar / vsPar', () => {
  it('carte complète', () => {
    expect(roundTotal(fullCard)).toBe(90)
    expect(roundPar(fullCard)).toBe(72)
    expect(vsPar(fullCard)).toBe(18)
  })

  it('score total seulement', () => {
    expect(roundTotal(totalOnly)).toBe(97)
    expect(roundPar(totalOnly)).toBe(72)
    expect(vsPar(totalOnly)).toBe(25)
  })

  it('total seulement sans score → null', () => {
    expect(roundTotal({ ...totalOnly, totalScore: undefined })).toBeNull()
    expect(vsPar({ ...totalOnly, totalScore: undefined })).toBeNull()
  })

  it('partie écourtée : seuls les trous joués comptent', () => {
    // scores joués : 5+5+4+6+5+5+4+5+6+5+4+5 = 59 ; pars : 4+4+3+5+4+4+3+4+5+4+3+4 = 47
    expect(roundTotal(shortened)).toBe(59)
    expect(roundPar(shortened)).toBe(47)
    expect(vsPar(shortened)).toBe(12)
  })

  it('9 trous', () => {
    expect(roundTotal(nineHole)).toBe(43)
    expect(roundPar(nineHole)).toBe(36)
    expect(vsPar(nineHole)).toBe(7)
  })

  it('gestion des null : carte vide', () => {
    const empty: ScoredRound = { ...fullCard, scores: Array(18).fill(null) }
    expect(roundTotal(empty)).toBeNull()
    expect(vsPar(empty)).toBeNull()
    expect(roundPar(empty)).toBe(0)
    expect(holesEntered(empty.scores)).toBe(0)
  })

  it('trous non consécutifs manquants', () => {
    const r: ScoredRound = {
      ...nineHole,
      scores: [5, null, 6, null, 4, 4, 5, 6, 5],
    }
    expect(roundTotal(r)).toBe(35)
    expect(roundPar(r)).toBe(36 - 3 - 4)
    expect(holesEntered(r.scores)).toBe(7)
  })
})

describe('classifyHole', () => {
  it('classe chaque résultat', () => {
    expect(classifyHole(1, 3)).toBe('eagle')
    expect(classifyHole(2, 5)).toBe('eagle') // albatros = aigle ou mieux
    expect(classifyHole(3, 5)).toBe('eagle')
    expect(classifyHole(3, 4)).toBe('birdie')
    expect(classifyHole(4, 4)).toBe('par')
    expect(classifyHole(5, 4)).toBe('bogey')
    expect(classifyHole(6, 4)).toBe('double')
    expect(classifyHole(10, 4)).toBe('double')
  })
})

describe('subtotals', () => {
  it('18 trous : aller et retour', () => {
    const s = subtotals(fullCard.scores, PARS18, '18')
    expect(s.aller).toEqual({ score: 45, par: 36, entered: 9, holes: 9 })
    expect(s.retour).toEqual({ score: 45, par: 36, entered: 9, holes: 9 })
  })

  it('aller seulement', () => {
    const s = subtotals(nineHole.scores, PARS9, 'front9')
    expect(s.aller?.score).toBe(43)
    expect(s.retour).toBeNull()
  })

  it('retour seulement', () => {
    const s = subtotals(nineHole.scores, PARS9, 'back9')
    expect(s.aller).toBeNull()
    expect(s.retour?.score).toBe(43)
  })

  it('moitié vide → score null', () => {
    const s = subtotals(shortened.scores, PARS18, '18')
    expect(s.aller?.score).toBe(45)
    expect(s.retour?.score).toBe(14)
    expect(s.retour?.entered).toBe(3)
    const empty = subtotals(Array(18).fill(null), PARS18, '18')
    expect(empty.aller?.score).toBeNull()
  })
})

describe('admissibilité', () => {
  it('moyennes : complète et non écourtée, dans les deux modes', () => {
    expect(isEligibleForAverages(fullCard)).toBe(true)
    expect(isEligibleForAverages(totalOnly)).toBe(true)
    expect(isEligibleForAverages(nineHole)).toBe(true)
    expect(isEligibleForAverages(shortened)).toBe(false)
    expect(isEligibleForAverages({ ...totalOnly, shortened: true })).toBe(false)
    expect(isEligibleForAverages({ ...fullCard, status: 'draft' })).toBe(false)
  })

  it('stats par trou : mode carte seulement, écourtées incluses', () => {
    expect(isEligibleForHoleStats(fullCard)).toBe(true)
    expect(isEligibleForHoleStats(shortened)).toBe(true)
    expect(isEligibleForHoleStats(nineHole)).toBe(true)
    expect(isEligibleForHoleStats(totalOnly)).toBe(false)
  })

  it('liste mixte', () => {
    const list = [fullCard, totalOnly, shortened, nineHole]
    expect(list.filter(isEligibleForAverages)).toHaveLength(3)
    expect(list.filter(isEligibleForHoleStats)).toHaveLength(3)
    const avgTotals = list.filter(isEligibleForAverages).map((r) => roundTotal(r))
    expect(avgTotals).toEqual([90, 97, 43])
  })
})

describe('utilitaires', () => {
  it('formatVsPar', () => {
    expect(formatVsPar(0)).toBe('E')
    expect(formatVsPar(5)).toBe('+5')
    expect(formatVsPar(-2)).toBe('−2')
    expect(formatVsPar(null)).toBe('–')
  })

  it('holeNumber et parsForHoles', () => {
    expect(holeNumber('back9', 0)).toBe(10)
    expect(holeNumber('18', 17)).toBe(18)
    expect(parsForHoles(PARS18, 'front9')).toEqual(PARS18.slice(0, 9))
    expect(parsForHoles(PARS18, 'back9')).toEqual(PARS18.slice(9))
    expect(parsForHoles(PARS9, '9')).toEqual(PARS9)
  })
})
