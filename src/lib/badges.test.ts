import { describe, expect, it } from 'vitest'
import type { Course, Round } from '../data/db'
import { buildDemoData, DEMO_TEST_ANCHOR } from '../data/demo'
import { BADGE_COUNT, BADGE_DEFS, evaluateBadges, newlyUnlocked, unlockedInSeason } from './badges'

const P18 = [4, 4, 3, 5, 4, 4, 3, 4, 5, 4, 3, 4, 5, 4, 4, 3, 4, 5] // 72
const P9 = [4, 3, 4, 5, 3, 4, 4, 3, 5]
const A: Course = { id: 'A', name: 'Alpha', holeCount: 18, pars: P18, createdAt: '', archived: false }
const N: Course = { id: 'N', name: 'Neuf', holeCount: 9, pars: P9, createdAt: '', archived: false }
const COURSES = [A, N]

let seq = 0
/** Carte : `over` = écart au par par trou (nombre ou tableau). */
function card(date: string, over: number | number[], extra: Partial<Round> = {}, course: Course = A): Round {
  const pars = extra.parsSnapshot ?? course.pars
  const o = (i: number) => (Array.isArray(over) ? over[i] : over)
  return {
    id: `r${seq++}`,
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
    ...extra,
  }
}
const total = (date: string, score: number, extra: Partial<Round> = {}) =>
  card(date, 0, { entryMode: 'total', scores: [], totalScore: score, ...extra })

/** Score 18 trous exact : 72 + n, réparti en bogeys (n ≤ 18). */
const score18 = (date: string, n: number, extra: Partial<Round> = {}) =>
  card(date, P18.map((_, i) => (i < n ? 1 : 0)), extra)

const get = (id: string, rounds: Round[]) => evaluateBadges(rounds, COURSES).find((b) => b.id === id)!

describe('catalogue', () => {
  it('20 badges, identifiants uniques, textes présents', () => {
    expect(BADGE_COUNT).toBe(20)
    expect(new Set(BADGE_DEFS.map((d) => d.id)).size).toBe(20)
    for (const b of evaluateBadges([], COURSES)) {
      expect(b.name).toBeTruthy()
      expect(b.description).toBeTruthy()
      expect(b.unlocked).toBe(false)
    }
  })
})

describe('progression', () => {
  it('premiere-carte', () => {
    expect(get('premiere-carte', []).unlocked).toBe(false)
    const b = get('premiere-carte', [card('2026-06-02', 1), card('2026-05-01', 1)])
    expect(b).toMatchObject({ unlocked: true, unlockedAt: '2026-05-01' })
  })

  it('sous-100 … sous-85 : parties de 18 trous admissibles seulement', () => {
    const rs = [
      total('2026-05-01', 99), // sous 100
      score18('2026-05-10', 10, { shortened: true, scores: [...P18.slice(0, 9).map((p) => p), ...Array(9).fill(null)] }), // écourtée : ignorée
      card('2026-05-20', 0, {}, N), // 9 trous : ignorée
      score18('2026-06-01', 16), // 88 : sous 95 et 90
    ]
    expect(get('sous-100', rs)).toMatchObject({ unlocked: true, unlockedAt: '2026-05-01' })
    expect(get('sous-95', rs)).toMatchObject({ unlocked: true, unlockedAt: '2026-06-01' })
    expect(get('sous-90', rs)).toMatchObject({ unlocked: true, unlockedAt: '2026-06-01' })
    expect(get('sous-85', rs).unlocked).toBe(false)
    expect(get('sous-100', [total('2026-05-01', 100)]).unlocked).toBe(false)
  })

  it('premier-oiselet (y compris sur une partie écourtée)', () => {
    const birdie = card('2026-07-01', [-1, ...Array(17).fill(1)])
    const short = card('2026-06-01', 0, { shortened: true, scores: [3, ...Array(17).fill(null)] }) // 3 sur un par 4
    expect(get('premier-oiselet', [card('2026-05-01', 0), birdie]).unlockedAt).toBe('2026-07-01')
    expect(get('premier-oiselet', [birdie, short]).unlockedAt).toBe('2026-06-01')
    expect(get('premier-oiselet', [total('2026-05-01', 70)]).unlocked).toBe(false)
  })

  it('aigle-royal', () => {
    expect(get('aigle-royal', [card('2026-05-01', -1)]).unlocked).toBe(false)
    expect(get('aigle-royal', [card('2026-05-01', [0, 0, 0, -2, ...Array(14).fill(1)])]).unlocked).toBe(true)
  })

  it('trou-dun-coup', () => {
    const ace = card('2026-05-01', [0, 0, -2, ...Array(15).fill(1)]) // trou 3 : par 3 → 1
    expect(ace.scores[2]).toBe(1)
    expect(get('trou-dun-coup', [ace]).unlocked).toBe(true)
    expect(get('trou-dun-coup', [card('2026-05-01', -1)]).unlocked).toBe(false)
  })

  it('neuf-propre : aller, retour ou 9 trous sans double', () => {
    const backClean = card('2026-05-01', [2, ...Array(8).fill(0), ...Array(9).fill(1)])
    expect(get('neuf-propre', [backClean]).unlocked).toBe(true)
    const bothDirty = card('2026-05-01', [2, ...Array(8).fill(0), 2, ...Array(8).fill(0)])
    expect(get('neuf-propre', [bothDirty]).unlocked).toBe(false)
    expect(get('neuf-propre', [card('2026-05-01', 1, {}, N)]).unlocked).toBe(true)
    const incomplete = card('2026-05-01', 0, { shortened: true, scores: [...P18.slice(0, 8), ...Array(10).fill(null)] })
    expect(get('neuf-propre', [incomplete]).unlocked).toBe(false)
  })

  it('sans-degat : 18 trous admissible sans triple', () => {
    expect(get('sans-degat', [card('2026-05-01', 2)]).unlocked).toBe(true)
    expect(get('sans-degat', [card('2026-05-01', [3, ...Array(17).fill(0)])]).unlocked).toBe(false)
    expect(get('sans-degat', [total('2026-05-01', 80)]).unlocked).toBe(false)
  })

  it('record-perso : il faut une partie antérieure', () => {
    expect(get('record-perso', [score18('2026-05-01', 10)]).unlocked).toBe(false)
    expect(get('record-perso', [score18('2026-05-01', 10), score18('2026-05-08', 12)]).unlocked).toBe(false)
    const b = get('record-perso', [score18('2026-05-01', 10), score18('2026-05-08', 12), total('2026-05-15', 81)])
    expect(b).toMatchObject({ unlocked: true, unlockedAt: '2026-05-15' })
  })

  it('en-progres : ≥ 5 parties dans chaque saison', () => {
    const y1 = [96, 98, 95, 97, 99].map((s, i) => total(`2025-06-0${i + 1}`, s)) // moy. 97
    const y2 = [99, 97, 95, 94, 93, 90].map((s, i) => total(`2026-06-0${i + 1}`, s))
    // moyenne courante 2026 : à 5 parties = 95,6 < 97 → 5e partie
    expect(get('en-progres', [...y1, ...y2])).toMatchObject({ unlocked: true, unlockedAt: '2026-06-05' })
    expect(get('en-progres', [...y1, ...y2.slice(0, 4)]).unlocked).toBe(false)
    expect(get('en-progres', [...y1.slice(0, 4), ...y2]).unlocked).toBe(false)
  })
})

describe('pour le plaisir', () => {
  const courses = ['c1', 'c2', 'c3', 'c4', 'c5'].map(
    (id): Course => ({ id, name: id, holeCount: 18, pars: P18, createdAt: '', archived: false }),
  )

  it('exploratrice : 5 parcours, avec progression', () => {
    const rs = courses.map((c, i) => card(`2026-05-0${i + 1}`, 1, {}, c))
    expect(evaluateBadges(rs.slice(0, 3), courses).find((b) => b.id === 'exploratrice')).toMatchObject({
      unlocked: false,
      progress: { current: 3, target: 5 },
    })
    expect(evaluateBadges(rs, courses).find((b) => b.id === 'exploratrice')).toMatchObject({
      unlocked: true,
      unlockedAt: '2026-05-05',
    })
  })

  it('fidele : 10 parties sur le même parcours', () => {
    const rs = Array.from({ length: 10 }, (_, i) => card(`2026-05-${String(i + 10)}`, 1))
    expect(get('fidele', rs.slice(0, 9)).progress).toEqual({ current: 9, target: 10 })
    expect(get('fidele', rs)).toMatchObject({ unlocked: true, unlockedAt: '2026-05-19' })
  })

  it('brave-la-pluie : 3 parties sous la pluie', () => {
    const rs = [1, 2, 3, 4].map((d) => card(`2026-05-0${d}`, 1, { weather: d === 2 ? 'soleil' : 'pluie' }))
    expect(get('brave-la-pluie', rs.slice(0, 3)).progress).toEqual({ current: 2, target: 3 })
    expect(get('brave-la-pluie', rs)).toMatchObject({ unlocked: true, unlockedAt: '2026-05-04' })
  })

  it('marathonienne : 20 parties dans une saison', () => {
    const rs = Array.from({ length: 20 }, (_, i) => total(`2026-${String(5 + Math.floor(i / 10)).padStart(2, '0')}-${String(10 + (i % 10))}`, 100))
    expect(get('marathonienne', rs.slice(0, 19)).unlocked).toBe(false)
    expect(get('marathonienne', rs).unlocked).toBe(true)
    const split = [...rs.slice(0, 10), ...rs.slice(10).map((r) => ({ ...r, date: r.date.replace('2026', '2025') }))]
    expect(get('marathonienne', split).progress).toEqual({ current: 10, target: 20 })
  })

  it('trou-maudit : 5 bogueys ou pire sur le même trou, nommé une fois débloqué', () => {
    const rs = [1, 2, 3, 4, 5].map((d) => card(`2026-05-0${d}`, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, d % 2 ? 1 : 3]))
    const locked = get('trou-maudit', rs.slice(0, 4))
    expect(locked).toMatchObject({ unlocked: false, progress: { current: 4, target: 5 } })
    expect(locked.description).not.toContain('Alpha')
    const b = get('trou-maudit', rs)
    expect(b).toMatchObject({ unlocked: true, unlockedAt: '2026-05-05', context: { courseName: 'Alpha', hole: 18 } })
    expect(b.description).toContain('18')
    expect(b.description).toContain('Alpha')
  })

  it('putter-magique : 18 trous complets, putts complets ≤ 30', () => {
    const good = card('2026-05-01', 1, { putts: [...Array(12).fill(2), ...Array(6).fill(1)] }) // 30
    const bad = card('2026-05-01', 1, { putts: Array(18).fill(2) }) // 36
    const partial = card('2026-05-01', 1, { putts: [...Array(17).fill(1), null] })
    expect(get('putter-magique', [good]).unlocked).toBe(true)
    expect(get('putter-magique', [bad, partial]).unlocked).toBe(false)
    expect(get('putter-magique', [total('2026-05-01', 90, { totalPutts: 29 })]).unlocked).toBe(true)
  })

  it('reguliere : 3 parties de 18 trous consécutives à ≤ 3 coups', () => {
    const s = (d: string, n: number) => total(d, n)
    expect(get('reguliere', [s('2026-05-01', 90), s('2026-05-02', 95), s('2026-05-03', 92)]).unlocked).toBe(false)
    expect(get('reguliere', [s('2026-05-01', 90), s('2026-05-02', 93), s('2026-05-03', 91)])).toMatchObject({
      unlocked: true,
      unlockedAt: '2026-05-03',
    })
    // une partie de 9 trous entre deux ne casse pas la série (non admissible)
    const nine = card('2026-05-02', 0, {}, N)
    expect(get('reguliere', [s('2026-05-01', 90), nine, s('2026-05-03', 91), s('2026-05-04', 92)]).unlocked).toBe(true)
  })

  it('pressee : une partie avant le 1er mai', () => {
    expect(get('pressee', [card('2026-05-01', 1)]).unlocked).toBe(false)
    expect(get('pressee', [card('2026-05-01', 1), card('2026-04-30', 1)])).toMatchObject({
      unlocked: true,
      unlockedAt: '2026-04-30',
    })
  })
})

describe('nouveaux badges et saisons', () => {
  it('newlyUnlocked / unlockedInSeason', () => {
    // 2025 : carte de 90 ; 2026 : total de 89 (nouveau record, sous 90)
    const badges = evaluateBadges([card('2025-04-20', 1), total('2026-06-01', 89)], COURSES)
    const first = ['neuf-propre', 'premiere-carte', 'pressee', 'sans-degat', 'sous-100', 'sous-95']
    expect(newlyUnlocked(badges, first).map((b) => b.id).sort()).toEqual(['record-perso', 'sous-90'])
    expect(newlyUnlocked(badges, [...first, 'record-perso', 'sous-90'])).toEqual([])
    expect(unlockedInSeason(badges, 2025).map((b) => b.id).sort()).toEqual(first)
    expect(unlockedInSeason(badges, 2026).map((b) => b.id).sort()).toEqual(['record-perso', 'sous-90'])
  })

  it('données de démo : plusieurs badges, aucun lié aux partenaires', () => {
    const { rounds, courses } = buildDemoData({ anchor: DEMO_TEST_ANCHOR })
    const badges = evaluateBadges(rounds, courses)
    const n = badges.filter((b) => b.unlocked).length
    expect(n).toBeGreaterThan(8)
    expect(n).toBeLessThan(20)
    for (const b of badges) expect(JSON.stringify(b)).not.toMatch(/Louise|Denise|Jacques|Francine|Michel|Sylvie/)
  })
})
