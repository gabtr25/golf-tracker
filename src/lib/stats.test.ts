import { describe, expect, it } from 'vitest'
import type { Course, Round } from '../data/db'
import { buildDemoData, DEMO_TEST_ANCHOR } from '../data/demo'
import {
  byParType,
  courseHoleStats,
  courseStats,
  defaultSeason,
  frontVsBack,
  happyPlace,
  holeResultDistribution,
  availableFormats,
  defaultFormat,
  formatKpis,
  hasPuttData,
  kpis,
  resolveFormat,
  nemesisCourse,
  nemesisHole,
  favoriteHole,
  putting,
  scoreSeries,
  seasonComparison,
} from './stats'

const P18 = [4, 4, 3, 5, 4, 4, 3, 4, 5, 4, 3, 4, 5, 4, 4, 3, 4, 5] // 72 (aller 36 / retour 36)
const P9 = [4, 3, 4, 5, 3, 4, 4, 3, 5] // 35

const courseA: Course = { id: 'A', name: 'Alpha', holeCount: 18, pars: P18, createdAt: '', archived: false }
const courseB: Course = { id: 'B', name: 'Bêta', holeCount: 18, pars: P18, createdAt: '', archived: false }
const courseN: Course = { id: 'N', name: 'Neuf', holeCount: 9, pars: P9, createdAt: '', archived: false }

let n = 0
function card(course: Course, date: string, overPerHole: number[] | number, extra: Partial<Round> = {}): Round {
  const pars = extra.parsSnapshot ?? course.pars
  const over = (i: number) => (Array.isArray(overPerHole) ? overPerHole[i] : overPerHole)
  return {
    id: `r${n++}`,
    courseId: course.id,
    courseNameSnapshot: course.name,
    date,
    holesPlayed: course.holeCount === 18 ? '18' : '9',
    parsSnapshot: pars,
    entryMode: 'holes',
    scores: pars.map((p, i) => p + over(i)),
    shortened: false,
    status: 'complete',
    createdAt: `${date}T10:00:00Z`,
    updatedAt: `${date}T10:00:00Z`,
    ...extra,
  }
}
function total(course: Course, date: string, score: number, extra: Partial<Round> = {}): Round {
  return card(course, date, 0, { entryMode: 'total', scores: [], totalScore: score, ...extra })
}

const noNaN = (o: unknown) => expect(JSON.stringify(o)).not.toMatch(/NaN|Infinity/)

describe('données vides', () => {
  it('aucune valeur NaN, nulls partout', () => {
    const k = kpis([])
    expect(k).toEqual({
      roundsPlayed: 0,
      holesPlayed: 0,
      avg18: null,
      best18: null,
      avg9: null,
      best9: null,
      avgVsParPerRound: null,
      avgPutts18: null,
      rounds9: 0,
    })
    expect(scoreSeries([])).toEqual([])
    expect(seasonComparison([])).toEqual([])
    const d = holeResultDistribution([])
    expect(d.total).toBe(0)
    expect(d.pct.par).toBe(0)
    expect(byParType([]).every((r) => r.avgVsPar === null)).toBe(true)
    expect(frontVsBack([]).aller.avgVsPar).toBeNull()
    expect(putting([])).toEqual({ holes: 0, avgPerHole: null, onePuttPct: null, threePuttPlus: 0 })
    expect(courseStats([], [courseA])).toEqual([])
    expect(courseHoleStats([], courseA).every((h) => h.attempts === 0 && h.avgScore === null)).toBe(true)
    expect(happyPlace([])).toBeNull()
    expect(nemesisHole([], [courseA])).toBeNull()
    noNaN([d, byParType([]), frontVsBack([]), courseHoleStats([], courseA)])
  })
})

describe('kpis', () => {
  const rounds = [
    card(courseA, '2026-05-01', 1), // 90 (+18)
    card(courseA, '2026-06-01', [1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0]), // 81 (+9)
    total(courseA, '2026-06-15', 99, { totalPutts: 36 }), // 99 (+27)
    card(courseA, '2026-07-01', 2, { shortened: true, scores: [...P18.slice(0, 10).map((p) => p + 2), ...Array(8).fill(null)] }),
    card(courseN, '2026-07-10', 1), // 44
    card(courseA, '2026-08-01', 1, {
      holesPlayed: 'back9',
      parsSnapshot: P18.slice(9),
      scores: P18.slice(9).map((p) => p + 1),
    }), // 45
  ]

  it('compte toutes les parties, moyennes sur les parties admissibles', () => {
    const k = kpis(rounds)
    expect(k.roundsPlayed).toBe(6)
    expect(k.holesPlayed).toBe(18 + 18 + 18 + 10 + 9 + 9)
    expect(k.avg18).toBe(90) // (90 + 81 + 99) / 3 — l'écourtée est exclue
    expect(k.best18).toBe(81)
    expect(k.avg9).toBe(44.5)
    expect(k.best9).toBe(44)
    expect(k.rounds9).toBe(2)
    expect(k.avgVsParPerRound).toBe(18)
  })

  it('putts par partie : données complètes seulement', () => {
    const withPutts = card(courseA, '2026-09-01', 1, { putts: Array(18).fill(2) })
    const partial = card(courseA, '2026-09-02', 1, { putts: [...Array(17).fill(2), null] })
    expect(kpis([withPutts, partial]).avgPutts18).toBe(36)
    expect(kpis([withPutts, partial, rounds[2]]).avgPutts18).toBe(36)
    expect(kpis([partial]).avgPutts18).toBeNull()
  })

  it('seulement des parties « total »', () => {
    const only = [total(courseA, '2026-05-01', 95), total(courseA, '2026-05-08', 91)]
    const k = kpis(only)
    expect(k.avg18).toBe(93)
    expect(holeResultDistribution(only).total).toBe(0)
    expect(byParType(only)[0].avgScore).toBeNull()
    expect(putting(only).avgPerHole).toBeNull()
    expect(courseHoleStats(only, courseA)[0].attempts).toBe(0)
    expect(courseStats(only, [courseA])[0].avgVsParPerHole).toBeCloseTo(21 / 18)
  })

  it('seulement des 9 trous', () => {
    const only = [card(courseN, '2026-05-01', 1), card(courseN, '2026-05-02', 2)]
    const k = kpis(only)
    expect(k.avg18).toBeNull()
    expect(k.avg9).toBe(48.5)
    expect(scoreSeries(only)).toEqual([])
    expect(frontVsBack(only).retour.avgVsPar).toBeNull()
    expect(frontVsBack(only).aller.avgVsPar).toBe(1.5)
    expect(courseStats(only, [courseN])[0].avg).toBe(48.5)
  })

  it('parcours de 18 trous joué seulement en 9 : moyenne des 9 trous, étiquetée', () => {
    const halves = [
      card(courseA, '2026-05-01', 1, { holesPlayed: 'front9', parsSnapshot: P18.slice(0, 9), scores: P18.slice(0, 9).map((p) => p + 1) }),
      card(courseA, '2026-05-02', 2, { holesPlayed: 'back9', parsSnapshot: P18.slice(9), scores: P18.slice(9).map((p) => p + 2) }),
    ]
    const row = courseStats(halves, [courseA])[0]
    expect(row).toMatchObject({ avg: 49.5, best: 45, avgHoles: 9 }) // 45 et 54
    // Dès qu'une partie de 18 existe, la moyenne redevient celle des 18 trous
    const mixed = courseStats([...halves, total(courseA, '2026-06-01', 90)], [courseA])[0]
    expect(mixed).toMatchObject({ avg: 90, best: 90, avgHoles: 18 })
    expect(courseStats([card(courseN, '2026-05-01', 1)], [courseN])[0].avgHoles).toBe(9)
  })
})

describe('format 18 / 9 trous', () => {
  const nine = (date: string, over = 1, extra: Partial<Round> = {}) => card(courseN, date, over, extra)
  const aller = (date: string) =>
    card(courseA, date, 1, { holesPlayed: 'front9', parsSnapshot: P18.slice(0, 9), scores: P18.slice(0, 9).map((p) => p + 1) })

  it('défaut : le format qui a le plus de parties admissibles ; égalité ⇒ 18', () => {
    expect(defaultFormat([])).toBe('18')
    expect(defaultFormat([nine('2026-05-01')])).toBe('9')
    expect(defaultFormat([total(courseA, '2026-05-01', 95), nine('2026-05-02')])).toBe('18') // égalité
    expect(defaultFormat([total(courseA, '2026-05-01', 95), nine('2026-05-02'), aller('2026-05-03')])).toBe('9') // aller compte en 9
    // Les écourtées ne comptent pas : 1 partie de 18 contre 1 de 9 admissible ⇒ égalité ⇒ 18
    const shortNine = nine('2026-05-04', 1, { shortened: true, scores: [...P9.slice(0, 5), ...Array(4).fill(null)] })
    expect(defaultFormat([total(courseA, '2026-05-01', 95), nine('2026-05-02'), shortNine])).toBe('18')
  })

  it('formats disponibles et format demandé dans l’URL', () => {
    const mixed = [total(courseA, '2026-05-01', 95), nine('2026-05-02'), nine('2026-05-03')]
    expect(availableFormats(mixed)).toEqual(['18', '9'])
    expect(availableFormats([nine('2026-05-02')])).toEqual(['9'])
    expect(availableFormats([])).toEqual([])
    expect(resolveFormat(mixed, null)).toBe('9')
    expect(resolveFormat(mixed, '18')).toBe('18')
    expect(resolveFormat(mixed, 'abc')).toBe('9')
    // Format demandé sans partie ⇒ retour au défaut
    expect(resolveFormat([nine('2026-05-02')], '18')).toBe('9')
  })

  it('une seule partie : pas de moyenne, mais record et écart à la normale', () => {
    const k = formatKpis([total(courseA, '2026-05-01', 95)], '18')
    expect(k.rounds).toBe(1)
    expect(k.average).toBeNull()
    expect(k.best).toEqual({ score: 95, courseName: 'Alpha', date: '2026-05-01' })
    expect(k.avgVsPar).toBe(23)
  })

  it('9 trous : moyenne, record, écart, putts et série sur les parties de 9 (aller/retour inclus)', () => {
    const rs = [nine('2026-05-01', 1, { putts: Array(9).fill(2) }), aller('2026-05-02'), total(courseA, '2026-05-03', 90)]
    const k = formatKpis(rs, '9')
    expect(k.rounds).toBe(2)
    expect(k.average).toBe(44.5) // 44 et 45
    expect(k.best?.score).toBe(44)
    expect(k.avgVsPar).toBe(9)
    expect(k.avgPutts).toBe(18)
    expect(scoreSeries(rs, '9').map((p) => p.score)).toEqual([44, 45])
    expect(formatKpis(rs, '18').average).toBeNull() // une seule partie de 18
    noNaN([k, formatKpis([], '9'), formatKpis([], '18')])
  })

  it('données de putts', () => {
    expect(hasPuttData([total(courseA, '2026-05-01', 95)])).toBe(false)
    expect(hasPuttData([total(courseA, '2026-05-01', 95, { totalPutts: 34 })])).toBe(true)
    expect(hasPuttData([card(courseA, '2026-05-01', 1, { putts: [2, ...Array(17).fill(null)] })])).toBe(true)
  })

  it('démo : 18 trous par défaut, les deux formats disponibles', () => {
    const { rounds } = buildDemoData({ anchor: DEMO_TEST_ANCHOR })
    expect(defaultFormat(rounds)).toBe('18')
    expect(availableFormats(rounds)).toEqual(['18', '9'])
  })
})

describe('scoreSeries / seasonComparison', () => {
  it('ordre chronologique et moyenne mobile sur 5', () => {
    const rs = [90, 92, 94, 96, 98, 80].map((s, i) => total(courseA, `2026-0${i + 1}-10`, s))
    const series = scoreSeries([...rs].reverse())
    expect(series.map((p) => p.score)).toEqual([90, 92, 94, 96, 98, 80])
    expect(series[0].rolling).toBe(90)
    expect(series[4].rolling).toBe(94)
    expect(series[5].rolling).toBe(92) // (92+94+96+98+80)/5
    expect(series[5].vsPar).toBe(8)
  })

  it('par saison', () => {
    const rs = [total(courseA, '2025-06-01', 98), total(courseA, '2025-07-01', 96), total(courseA, '2026-06-01', 92)]
    expect(seasonComparison(rs)).toEqual([
      { year: 2025, rounds: 2, avg: 97, best: 96, avgVsPar: 25 },
      { year: 2026, rounds: 1, avg: 92, best: 92, avgVsPar: 20 },
    ])
  })
})

describe('statistiques par trou', () => {
  // Aller : par partout; retour : bogey partout; trou 1 en oiselet, trou 2 en double
  const over = [-1, 2, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1]
  const r = card(courseA, '2026-06-01', over, { putts: [1, 3, ...Array(16).fill(2)] })

  it('répartition des résultats', () => {
    const d = holeResultDistribution([r])
    expect(d.total).toBe(18)
    expect(d.counts).toEqual({ eagle: 0, birdie: 1, par: 7, bogey: 9, double: 1 })
    expect(d.pct.bogey).toBe(50)
  })

  it('écourtée : compte pour les trous joués', () => {
    const s = card(courseA, '2026-06-02', 0, { shortened: true, scores: [...P18.slice(0, 4), ...Array(14).fill(null)] })
    expect(holeResultDistribution([s]).total).toBe(4)
  })

  it('par type de par', () => {
    const rows = byParType([r])
    const p3 = rows.find((x) => x.par === 3)!
    expect(p3.holes).toBe(4)
    expect(p3.avgVsPar).toBe(0.5) // trous 3, 7 (par) et 11, 16 (bogey)
  })

  it('aller contre retour', () => {
    const fb = frontVsBack([r])
    expect(fb.aller.avgVsPar).toBeCloseTo(1 / 9)
    expect(fb.retour.avgVsPar).toBe(1)
  })

  it('putting', () => {
    const p = putting([r])
    expect(p.holes).toBe(18)
    expect(p.avgPerHole).toBe(2)
    expect(p.onePuttPct).toBeCloseTo(100 / 18)
    expect(p.threePuttPlus).toBe(1)
  })
})

describe('parcours', () => {
  const rounds = [
    card(courseA, '2026-05-01', 0), // A : +0 / trou
    card(courseA, '2026-05-02', 0),
    card(courseA, '2026-05-03', [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 3]),
    card(courseB, '2026-05-04', 1), // B : +1 / trou
    card(courseB, '2026-05-05', 1),
    total(courseB, '2026-05-06', 90),
    card(courseN, '2026-05-07', 2),
  ]
  const rows = courseStats(rounds, [courseA, courseB, courseN])

  it('statistiques par parcours', () => {
    const a = rows.find((x) => x.courseId === 'A')!
    expect(a.rounds).toBe(3)
    expect(a.avg).toBe(73)
    expect(a.best).toBe(72)
    expect(a.avgVsParPerHole).toBeCloseTo(3 / 54)
    expect(a.lastPlayed).toBe('2026-05-03')
    expect(rows.find((x) => x.courseId === 'N')!.avg).toBe(53)
  })

  it('coin de paradis et némésis (≥ 3 parties)', () => {
    expect(happyPlace(rows)?.courseId).toBe('A')
    expect(nemesisCourse(rows)?.courseId).toBe('B')
  })

  it('un seul parcours qualifié : pas de badge', () => {
    const single = courseStats(rounds.filter((r) => r.courseId === 'A'), [courseA])
    expect(happyPlace(single)).toBeNull()
    expect(nemesisCourse(single)).toBeNull()
  })

  it('trou par trou et trou némésis', () => {
    const holes = courseHoleStats(rounds, courseA)
    expect(holes).toHaveLength(18)
    expect(holes[17]).toEqual({ hole: 18, par: 5, attempts: 3, avgScore: 6, avgVsPar: 1, best: 5 })
    const nh = nemesisHole(rounds, [courseA, courseB, courseN])
    expect(nh).toMatchObject({ courseId: 'A', hole: 18, par: 5, avgScore: 6 })
  })

  describe('trou fétiche', () => {
    // Trois cartes sur Alpha : écart au par par trou (trou 1 → index 0)
    const three = (over: number[] | number, date = '2026-06') =>
      [1, 2, 3].map((d) => card(courseA, `${date}-0${d}`, over))
    const base = Array(18).fill(1)

    it('cas de base : plus petit écart au par, jamais la némésis', () => {
      const over = [...base]
      over[3] = -1 // trou 4 : oiselet chaque fois
      over[17] = 3 // trou 18 : némésis
      const rs = three(over)
      expect(favoriteHole(rs, [courseA])).toMatchObject({ courseId: 'A', hole: 4, par: 5, avgScore: 4, avgVsPar: -1 })
      expect(nemesisHole(rs, [courseA])?.hole).toBe(18)
    })

    it('égalités : plus d’essais, puis meilleure moyenne de coups, puis nom du parcours', () => {
      // Plus d'essais : trou 2 (4 essais) bat trou 1 (3 essais) à écart égal
      const over = [...base]
      over[0] = 0
      over[1] = 0
      over[17] = 3
      // 4e partie écourtée : seulement le trou 2, à la normale
      const fourth = card(courseA, '2026-06-04', 0, { shortened: true, scores: P18.map((p, i) => (i === 1 ? p : null)) })
      const rsAttempts = [...three(over), fourth]
      // trou 1 : 3 essais à 0 ; trou 2 : 4 essais à 0 ⇒ trou 2
      expect(courseHoleStats(rsAttempts, courseA)[0].avgVsPar).toBe(0)
      expect(courseHoleStats(rsAttempts, courseA)[1]).toMatchObject({ attempts: 4, avgVsPar: 0 })
      expect(favoriteHole(rsAttempts, [courseA])?.hole).toBe(2)

      // Moyenne de coups : trou 3 (par 3) et trou 1 (par 4) à la normale ⇒ trou 3 (3 coups)
      const o2 = [...base]
      o2[0] = 0
      o2[2] = 0
      o2[17] = 3
      expect(favoriteHole(three(o2), [courseA])?.hole).toBe(3)

      // Nom du parcours : même trou, mêmes scores sur Alpha et Bêta ⇒ Alpha
      const o3 = [...base]
      o3[0] = -1
      o3[17] = 3
      const rsB = [1, 2, 3].map((d) => card(courseB, `2026-07-0${d}`, o3))
      expect(favoriteHole([...rsB, ...three(o3)], [courseB, courseA])).toMatchObject({ courseId: 'A', hole: 1 })
    })

    it('moins de 3 essais : exclu', () => {
      const over = [...base]
      over[3] = -1
      const two = [1, 2].map((d) => card(courseA, `2026-06-0${d}`, over))
      expect(favoriteHole(two, [courseA])).toBeNull()
      // Trou 4 génial deux fois seulement, puis non joué (partie écourtée) : il n'est pas retenu
      const short = card(courseA, '2026-06-03', 1, { shortened: true, scores: [...P18.slice(0, 3).map((p) => p + 1), ...Array(15).fill(null)] })
      const fav = favoriteHole([...two, short], [courseA])
      expect(fav).not.toBeNull()
      expect(fav?.hole).not.toBe(4)
    })

    it('un seul trou qualifié : némésis seulement', () => {
      const one = [1, 2, 3].map((d) =>
        card(courseN, `2026-06-0${d}`, 0, { scores: [P9[0] - 1, ...Array(8).fill(null)], shortened: true }),
      )
      expect(nemesisHole(one, [courseN])?.hole).toBe(1)
      expect(favoriteHole(one, [courseN])).toBeNull()
      expect(favoriteHole([], [courseA])).toBeNull()
    })

    it('respecte les filtres reçus (saison, parcours)', () => {
      const good = [...base]
      good[3] = -1
      good[17] = 3
      const other = [...base]
      other[6] = -1
      other[17] = 3
      const rs = [...three(good, '2025-06'), ...three(other, '2026-06')]
      expect(favoriteHole(rs.filter((r) => r.date.startsWith('2025')), [courseA])?.hole).toBe(4)
      expect(favoriteHole(rs.filter((r) => r.date.startsWith('2026')), [courseA])?.hole).toBe(7)
      // Les parties « total » ne comptent pas
      expect(favoriteHole([total(courseA, '2026-05-01', 80), total(courseA, '2026-05-02', 80), total(courseA, '2026-05-03', 80)], [courseA])).toBeNull()
    })
  })

  it('trou némésis : ignoré sous 3 essais', () => {
    expect(nemesisHole(rounds.slice(0, 2), [courseA])).toBeNull()
    expect(nemesisHole([rounds[6]], [courseN])).toBeNull()
  })

  it('aller/retour sur un parcours de 18 : trous mappés sur le bon numéro', () => {
    const back = card(courseA, '2026-06-01', 2, {
      holesPlayed: 'back9',
      parsSnapshot: P18.slice(9),
      scores: P18.slice(9).map((p) => p + 2),
    })
    const holes = courseHoleStats([back], courseA)
    expect(holes[0].attempts).toBe(0)
    expect(holes[9]).toMatchObject({ hole: 10, attempts: 1, avgVsPar: 2 })
  })
})

describe('filtres et données de démo', () => {
  const demo = buildDemoData({ anchor: DEMO_TEST_ANCHOR })

  it('filtre qui ne donne aucune partie : tout reste propre', () => {
    const none = demo.rounds.filter((r) => r.date.startsWith('1999'))
    noNaN([
      kpis(none),
      scoreSeries(none),
      holeResultDistribution(none),
      byParType(none),
      frontVsBack(none),
      putting(none),
      courseStats(none, demo.courses),
      nemesisHole(none, demo.courses),
    ])
  })

  it('statistiques complètes sans NaN', () => {
    const rows = courseStats(demo.rounds, demo.courses)
    noNaN([kpis(demo.rounds), scoreSeries(demo.rounds), seasonComparison(demo.rounds), rows])
    expect(happyPlace(rows)).not.toBeNull()
    expect(nemesisCourse(rows)).not.toBeNull()
    expect(happyPlace(rows)!.courseId).not.toBe(nemesisCourse(rows)!.courseId)
    expect(nemesisHole(demo.rounds, demo.courses)).not.toBeNull()
  })

  it('saison par défaut', () => {
    expect(defaultSeason(demo.rounds, new Date(2026, 11, 1))).toBe(2026)
    expect(defaultSeason(demo.rounds, new Date(2027, 5, 1))).toBe(2026)
    expect(defaultSeason([], new Date(2027, 5, 1))).toBe(2027)
  })
})
