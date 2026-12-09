import type { Course, Round } from './db'
import { t } from '../i18n/fr'

export const BACKUP_APP_ID = 'golf-tracker'
export const BACKUP_VERSION = 1

export interface BackupFile {
  app: typeof BACKUP_APP_ID
  version: number
  exportedAt: string
  courses: Course[]
  rounds: Round[]
}

export type ValidationResult =
  | { ok: true; data: BackupFile }
  | { ok: false; error: string }

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)
const isStr = (v: unknown): v is string => typeof v === 'string'
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const isOptStr = (v: unknown) => v === undefined || isStr(v)
const isOptNum = (v: unknown) => v === undefined || isNum(v)
const isScoreArray = (v: unknown) => Array.isArray(v) && v.every((x) => x === null || isNum(x))

const HOLES = ['18', 'front9', 'back9', '9']
const WEATHER = ['soleil', 'nuageux', 'pluie', 'vent', 'chaud', 'froid']

/** Renvoie le nom du champ invalide, ou null si le parcours est valide. */
function checkCourse(c: unknown): string | null {
  if (!isObj(c)) return 'format'
  if (!isStr(c.id) || !c.id) return 'id'
  if (!isStr(c.name)) return 'name'
  if (c.holeCount !== 9 && c.holeCount !== 18) return 'holeCount'
  if (!Array.isArray(c.pars) || c.pars.length !== c.holeCount || !c.pars.every(isNum)) return 'pars'
  if (!isStr(c.createdAt)) return 'createdAt'
  if (typeof c.archived !== 'boolean') return 'archived'
  if (!isOptStr(c.notes)) return 'notes'
  return null
}

/** Renvoie le nom du champ invalide, ou null si la partie est valide. */
function checkRound(r: unknown): string | null {
  if (!isObj(r)) return 'format'
  if (!isStr(r.id) || !r.id) return 'id'
  if (!isStr(r.courseId)) return 'courseId'
  if (!isStr(r.courseNameSnapshot)) return 'courseNameSnapshot'
  if (!isStr(r.date) || !/^\d{4}-\d{2}-\d{2}/.test(r.date)) return 'date'
  if (!isStr(r.holesPlayed) || !HOLES.includes(r.holesPlayed)) return 'holesPlayed'
  if (!Array.isArray(r.parsSnapshot) || !r.parsSnapshot.every(isNum)) return 'parsSnapshot'
  if (r.entryMode !== 'holes' && r.entryMode !== 'total') return 'entryMode'
  if (!isScoreArray(r.scores)) return 'scores'
  if (r.putts !== undefined && !isScoreArray(r.putts)) return 'putts'
  if (!isOptNum(r.totalScore)) return 'totalScore'
  if (!isOptNum(r.totalPutts)) return 'totalPutts'
  if (r.entryMode === 'total' && !isNum(r.totalScore)) return 'totalScore'
  if (typeof r.shortened !== 'boolean') return 'shortened'
  if (r.partners !== undefined && !(Array.isArray(r.partners) && r.partners.every(isStr)))
    return 'partners'
  if (r.weather !== undefined && !(isStr(r.weather) && WEATHER.includes(r.weather))) return 'weather'
  if (!isOptNum(r.mood)) return 'mood'
  if (!isOptStr(r.notes)) return 'notes'
  if (r.status !== 'draft' && r.status !== 'complete') return 'status'
  if (!isStr(r.createdAt)) return 'createdAt'
  if (!isStr(r.updatedAt)) return 'updatedAt'
  return null
}

/** Valide un objet JSON importé. Les messages d'erreur sont prêts à afficher. */
export function validateBackup(input: unknown): ValidationResult {
  const e = t.backupErrors
  if (!isObj(input)) return { ok: false, error: e.notBackup }
  if (input.app !== BACKUP_APP_ID) return { ok: false, error: e.wrongApp }
  if (!isNum(input.version) || input.version > BACKUP_VERSION) return { ok: false, error: e.badVersion }
  if (!Array.isArray(input.courses) || !Array.isArray(input.rounds))
    return { ok: false, error: e.incomplete }
  for (let i = 0; i < input.courses.length; i++) {
    const field = checkCourse(input.courses[i])
    if (field) return { ok: false, error: e.badCourse(i + 1, field) }
  }
  for (let i = 0; i < input.rounds.length; i++) {
    const field = checkRound(input.rounds[i])
    if (field) return { ok: false, error: e.badRound(i + 1, field) }
  }
  return {
    ok: true,
    data: {
      app: BACKUP_APP_ID,
      version: input.version,
      exportedAt: isStr(input.exportedAt) ? input.exportedAt : '',
      courses: input.courses as Course[],
      rounds: input.rounds as Round[],
    },
  }
}
