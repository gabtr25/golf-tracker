/**
 * Données de démonstration (développement seulement).
 * Golfeuse d'environ 94 de moyenne (écart-type ~4) qui s'améliore de 3–4 coups
 * sur deux saisons.
 *
 * Génération entièrement déterministe : même graine + même date d'ancrage ⇒ mêmes données,
 * quels que soient l'horloge, le fuseau horaire ou la version de Node.
 * - aucune lecture de l'horloge (pas de Date.now() ni de new Date() sans argument) ;
 * - calculs de dates en UTC seulement ;
 * - aucun tri avec comparateur aléatoire (le nombre d'appels dépend du moteur JS) ;
 * - flux aléatoires séparés : partenaires, météo, putts… ne déplacent jamais les scores.
 */
import type { Course, HolesPlayed, Round, Weather } from './db'
import { parsForHoles } from '../lib/scoring'

function mulberry32(seed: number) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** 'AAAA-MM-JJ' à partir d'un horodatage, en UTC (indépendant du fuseau). */
const isoDateUtc = (ts: number) => {
  const d = new Date(ts)
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`
}

/** Graine par défaut (choisie pour les cibles : moyenne ~94, record ~86, gain 3–4 coups). */
export const DEMO_SEED = 1217
/** Date d'ancrage fixe utilisée par les tests. */
export const DEMO_TEST_ANCHOR = '2026-12-08'

/**
 * Dernière saison terminée à la date d'ancrage : la saison de démo se termine le 12 octobre,
 * donc à partir du 15 octobre c'est l'année de l'ancrage, sinon l'année précédente.
 */
export function lastDemoSeason(anchor: string): number {
  const [y, m, d] = anchor.slice(0, 10).split('-').map(Number)
  return m * 100 + d >= 1015 ? y : y - 1
}

/** Mélange de Fisher–Yates : exactement n − 1 tirages, quel que soit le moteur JS. */
function shuffle<T>(xs: readonly T[], r: () => number): T[] {
  const a = [...xs]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export function buildDemoData({ anchor, seed = DEMO_SEED }: { anchor: string; seed?: number }): {
  courses: Course[]
  rounds: Round[]
} {
  const lastSeason = lastDemoSeason(anchor)
  const rand = mulberry32(seed)
  // Flux séparé pour la répartition trou par trou (n'influence pas les totaux).
  const holeRand = mulberry32(seed * 7919 + 17)
  // Flux séparé pour les détails (putts, partenaires, météo, humeur, notes) : sans effet sur les scores.
  const extraRand = mulberry32(seed * 104729 + 31)
  const gaussOf = (r: () => number) => () => {
    const u = Math.max(r(), 1e-9)
    const v = r()
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)
  }
  const gauss = gaussOf(rand)
  const extraGauss = gaussOf(extraRand)
  const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x))
  const pick = <T,>(xs: readonly T[]) => xs[Math.floor(extraRand() * xs.length)]

  const created = `${lastSeason - 1}-04-20T12:00:00.000Z`
  const courses: Course[] = [
    {
      id: 'demo-lac',
      name: 'Club de golf du Lac-Vert',
      holeCount: 18,
      pars: [4, 4, 3, 5, 4, 4, 3, 4, 5, 4, 3, 4, 5, 4, 4, 3, 4, 5], // 72
      notes: 'Départs rouges.',
      createdAt: created,
      archived: false,
    },
    {
      id: 'demo-pins',
      name: 'Golf des Grands-Pins',
      holeCount: 18,
      pars: [5, 4, 3, 4, 4, 3, 4, 4, 5, 4, 4, 3, 5, 4, 3, 4, 4, 4], // 71
      createdAt: created,
      archived: false,
    },
    {
      id: 'demo-riviere',
      name: 'Club de golf de la Rivière',
      holeCount: 18,
      pars: [4, 3, 4, 4, 5, 3, 4, 4, 4, 4, 3, 4, 5, 3, 4, 4, 4, 4], // 70
      createdAt: created,
      archived: false,
    },
    {
      id: 'demo-erables',
      name: 'Golf municipal des Érables',
      holeCount: 9,
      pars: [4, 3, 4, 5, 3, 4, 4, 3, 5], // 35
      notes: 'Parfait pour un 9 trous après le souper.',
      createdAt: created,
      archived: false,
    },
  ]
  const [lac, pins, riviere, erables] = courses

  /** Difficulté propre à chaque parcours (coups au-dessus de la tendance, sur 18 trous). */
  const difficulty: Record<string, number> = {
    'demo-lac': 0,
    'demo-pins': 2,
    'demo-riviere': -1.5,
    'demo-erables': 0,
  }
  /** Trous « bêtes noires » : un coup de plus en moyenne. */
  const toughHole: Record<string, number> = { 'demo-pins': 12, 'demo-lac': 3 }

  const partnersPool = ['Louise', 'Denise', 'Jacques', 'Francine', 'Michel', 'Sylvie']
  const weathers: Weather[] = ['soleil', 'soleil', 'soleil', 'nuageux', 'nuageux', 'vent', 'chaud', 'froid']
  const notesPool = [
    'Belle normale au 7 !',
    'Le vent était fort sur le retour.',
    'Premier oiselet de la saison.',
    'Beaucoup de monde, partie lente.',
    'Bons coups de départ, putting à travailler.',
  ]

  const seasonsDef = [
    { year: lastSeason - 1, count: 21, from: 97, to: 94.8 },
    { year: lastSeason, count: 21, from: 93.4, to: 91 },
  ]

  // Positions (index global) des cas particuliers.
  const nineIdx = new Map<number, HolesPlayed>([
    [5, '9'],
    [13, 'front9'],
    [20, '9'],
    [27, '9'],
    [33, 'back9'],
    [38, '9'],
  ])
  const totalOnlyIdx = new Set([3, 11, 24, 36])
  const shortenedAt = new Map([
    [8, 12],
    [19, 14],
    [30, 11],
  ])

  /**
   * Répartit `target` coups sur les trous : écart au par par trou entre −1 et +4,
   * puis ajustement trou par trou jusqu'au total exact.
   */
  /**
   * Écart au par d'un trou : distribution asymétrique réaliste pour ~94
   * (oiselet 1,5 %, normale 24,5 %, boguey 43 %, double 21,5 %, triple+ 9,5 %).
   */
  const HOLE_DIST: [number, number][] = [
    [-1, 0.015],
    [0, 0.245],
    [1, 0.43],
    [2, 0.215],
    [3, 0.075],
    [4, 0.02],
  ]
  const sampleDiff = (shift: number) => {
    let r = holeRand() - shift
    for (const [d, p] of HOLE_DIST) {
      if ((r -= p) < 0) return d
    }
    return 4
  }

  /**
   * Répartit `target` coups sur les trous, puis ajuste trou par trou
   * (écart au par entre −1 et +4) jusqu'au total exact.
   */
  const distribute = (pars: number[], target: number, courseId: string, offset: number): number[] => {
    // Incliner la distribution vers la moyenne visée (moyenne de base ≈ +1,14 / trou;
    // décaler le seuil de δ déplace la moyenne d'environ 5δ).
    const targetMean = (target - pars.reduce((a, b) => a + b, 0)) / pars.length
    const tilt = -(targetMean - 1.14) / 5
    const s = pars.map((p, i) => {
      const shift = tilt + (p === 3 ? 0.06 : p === 5 ? -0.06 : 0) + (toughHole[courseId] === i + offset ? -0.3 : 0)
      return p + sampleDiff(shift)
    })
    let diff = target - s.reduce((a, b) => a + b, 0)
    let guard = 0
    while (diff !== 0 && guard++ < 500) {
      const i = Math.floor(holeRand() * s.length)
      const next = s[i] + Math.sign(diff)
      if (next - pars[i] >= -1 && next - pars[i] <= 4 && next >= 2) {
        s[i] = next
        diff -= Math.sign(diff)
      }
    }
    return s
  }

  const rounds: Round[] = []
  let g = 0
  for (const season of seasonsDef) {
    const start = Date.UTC(season.year, 4, 10, 12)
    const end = Date.UTC(season.year, 9, 12, 12)
    for (let i = 0; i < season.count; i++, g++) {
      const progress = i / (season.count - 1)
      const trend = season.from + (season.to - season.from) * progress
      const ts = start + ((end - start) * (i + 0.2 + rand() * 0.6)) / season.count
      const date = isoDateUtc(ts)

      // Parcours et trous joués
      let holes: HolesPlayed = '18'
      let course: Course
      const nine = nineIdx.get(g)
      if (nine === '9') {
        course = erables
        holes = '9'
      } else if (nine) {
        course = g % 2 ? lac : riviere
        holes = nine
      } else if (shortenedAt.has(g)) {
        course = lac
      } else {
        const r = rand()
        course = r < 0.45 ? lac : r < 0.75 ? pins : riviere
      }

      const pars = parsForHoles(course.pars, holes)
      const parTotal = pars.reduce((a, b) => a + b, 0)
      const noise = clamp(gauss() * 3.6, -2.2 * 3.6, 2.4 * 3.6)
      const over18 = trend - 72 + difficulty[course.id] + noise
      const target =
        holes === '18' ? Math.round(parTotal + over18) : Math.round(parTotal + over18 / 2 + gauss() * 0.8)
      const offset = holes === 'back9' ? 9 : 0
      const scores: (number | null)[] = distribute(pars, target, course.id, offset)

      const mode = totalOnlyIdx.has(g) ? 'total' : 'holes'
      let putts: (number | null)[] | undefined =
        mode === 'holes' && extraRand() < 0.6
          ? scores.map((sc) => {
              const r = extraRand()
              const pt = r < 0.15 ? 1 : r < 0.85 ? 2 : 3
              return sc === null ? null : Math.min(pt, sc - 1)
            })
          : undefined

      const cut = shortenedAt.get(g)
      if (cut !== undefined) {
        for (let h = cut; h < scores.length; h++) {
          scores[h] = null
          if (putts) putts[h] = null
        }
      }

      const nPartners = extraRand() < 0.2 ? 0 : 1 + Math.floor(extraRand() * 3)
      const partners = shuffle(partnersPool, extraRand).slice(0, nPartners)
      const createdAt = new Date(ts + 6 * 3600_000).toISOString()

      const round: Round = {
        id: `demo-r${String(g).padStart(2, '0')}`,
        courseId: course.id,
        courseNameSnapshot: course.name,
        date,
        holesPlayed: holes,
        parsSnapshot: pars,
        entryMode: mode,
        scores,
        shortened: cut !== undefined,
        status: 'complete',
        createdAt,
        updatedAt: createdAt,
      }
      if (partners.length) round.partners = partners
      if (extraRand() < 0.75) round.weather = cut !== undefined ? 'pluie' : pick(weathers)
      if (extraRand() < 0.6) round.mood = clamp(Math.round(3.4 + extraGauss()), 1, 5)
      if (extraRand() < 0.2) round.notes = pick(notesPool)

      if (mode === 'total') {
        round.totalScore = target
        round.scores = []
        if (extraRand() < 0.5) round.totalPutts = Math.round(pars.length * 1.95 + extraGauss() * 2)
        putts = undefined
      }
      if (putts) round.putts = putts
      rounds.push(round)
    }
  }

  return { courses, rounds }
}
