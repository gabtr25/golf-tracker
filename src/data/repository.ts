import { PRESET_COURSES } from './presetCourses'
import { GolfDB, type Course, type DraftState, type Round } from './db'
import { BACKUP_APP_ID, BACKUP_VERSION, type BackupFile } from './backup'

export type { Course, Round, DraftState } from './db'

export type CourseInput = Omit<Course, 'id' | 'createdAt' | 'archived'> &
  Partial<Pick<Course, 'id' | 'createdAt' | 'archived'>>

export type RoundInput = Omit<Round, 'id' | 'createdAt' | 'updatedAt'> &
  Partial<Pick<Round, 'id' | 'createdAt'>>

export type MetaKey =
  | 'persistGranted'
  | 'lastBackupAt'
  | 'seenBadges'
  | 'wrappedDismissedSeason'
  | 'presetCoursesSeeded'
  /** Elle a ouvert la page Parcours (ou modifié un parcours) : étape 1 du premier lancement. */
  | 'coursesReviewed'

/**
 * Point d'accès unique aux données. Les composants ne parlent qu'à cette
 * interface : une implémentation synchronisée (serveur) pourra remplacer
 * l'implémentation Dexie plus tard sans toucher à l'interface utilisateur.
 */
export interface Repository {
  // Parcours
  listCourses(opts?: { includeArchived?: boolean }): Promise<Course[]>
  getCourse(id: string): Promise<Course | undefined>
  saveCourse(input: CourseInput): Promise<Course>
  setCourseArchived(id: string, archived: boolean): Promise<void>
  /** Refuse (lève une erreur) si des parties utilisent ce parcours. */
  deleteCourse(id: string): Promise<void>
  countRoundsByCourse(): Promise<Record<string, number>>

  // Parties (complètes seulement)
  listRounds(): Promise<Round[]>
  getRound(id: string): Promise<Round | undefined>
  saveRound(input: RoundInput): Promise<Round>
  deleteRound(id: string): Promise<void>

  // Brouillon unique
  getDraft(): Promise<DraftState | null>
  saveDraft(state: DraftState): Promise<void>
  clearDraft(): Promise<void>

  // Méta / réglages (table clé-valeur)
  getMeta<T = unknown>(key: MetaKey): Promise<T | undefined>
  setMeta(key: MetaKey, value: unknown): Promise<void>

  // Parcours préchargés
  /**
   * Au premier lancement (aucun parcours, aucune partie) : ajoute les parcours de la région.
   * Ne s'exécute qu'une fois dans la vie de l'application (drapeau `presetCoursesSeeded`),
   * même si les données existaient déjà. Renvoie le nombre de parcours ajoutés.
   */
  seedPresetCourses(): Promise<number>

  // Badges déjà vus (les badges eux-mêmes sont calculés, jamais stockés)
  /** null = jamais initialisé (premier lancement). */
  getSeenBadges(): Promise<string[] | null>
  /** Ajoute ces identifiants à la liste des badges vus. */
  markBadgesSeen(ids: string[]): Promise<void>

  // Sauvegarde
  exportAll(): Promise<BackupFile>
  /** Remplace TOUTES les données par le contenu de la sauvegarde. */
  replaceAll(data: Pick<BackupFile, 'courses' | 'rounds'>): Promise<void>

  /** Notifie à chaque écriture (pour rafraîchir l'affichage). */
  subscribe(listener: () => void): () => void
}

export class CourseInUseError extends Error {
  constructor() {
    super('COURSE_IN_USE')
    this.name = 'CourseInUseError'
  }
}

const newId = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`

const nowIso = () => new Date().toISOString()

export class DexieRepository implements Repository {
  private db: GolfDB
  private listeners = new Set<() => void>()

  constructor(db = new GolfDB()) {
    this.db = db
  }

  private emit() {
    this.listeners.forEach((l) => l())
  }

  subscribe(listener: () => void) {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  /* Parcours */
  async listCourses(opts?: { includeArchived?: boolean }) {
    const all = await this.db.courses.toArray()
    return all
      .filter((c) => opts?.includeArchived || !c.archived)
      .sort((a, b) => a.name.localeCompare(b.name, 'fr-CA'))
  }

  getCourse(id: string) {
    return this.db.courses.get(id)
  }

  async saveCourse(input: CourseInput) {
    const existing = input.id ? await this.db.courses.get(input.id) : undefined
    const course: Course = {
      ...existing,
      ...input,
      id: input.id ?? newId(),
      createdAt: existing?.createdAt ?? input.createdAt ?? nowIso(),
      archived: input.archived ?? existing?.archived ?? false,
    }
    await this.db.courses.put(course)
    this.emit()
    return course
  }

  async setCourseArchived(id: string, archived: boolean) {
    await this.db.courses.update(id, { archived })
    this.emit()
  }

  async deleteCourse(id: string) {
    const n = await this.db.rounds.where('courseId').equals(id).count()
    if (n > 0) throw new CourseInUseError()
    await this.db.courses.delete(id)
    this.emit()
  }

  async countRoundsByCourse() {
    const out: Record<string, number> = {}
    await this.db.rounds.where('status').equals('complete').each((r) => {
      out[r.courseId] = (out[r.courseId] ?? 0) + 1
    })
    return out
  }

  /* Parties */
  async listRounds() {
    const all = await this.db.rounds.where('status').equals('complete').toArray()
    return all.sort((a, b) =>
      a.date === b.date ? b.createdAt.localeCompare(a.createdAt) : b.date.localeCompare(a.date),
    )
  }

  getRound(id: string) {
    return this.db.rounds.get(id)
  }

  async saveRound(input: RoundInput) {
    const existing = input.id ? await this.db.rounds.get(input.id) : undefined
    const round: Round = {
      ...input,
      id: input.id ?? newId(),
      createdAt: existing?.createdAt ?? input.createdAt ?? nowIso(),
      updatedAt: nowIso(),
    }
    await this.db.rounds.put(round)
    this.emit()
    return round
  }

  async deleteRound(id: string) {
    await this.db.rounds.delete(id)
    this.emit()
  }

  /* Brouillon */
  async getDraft() {
    const rec = await this.db.drafts.get('current')
    return rec?.state ?? null
  }

  async saveDraft(state: DraftState) {
    await this.db.drafts.put({ id: 'current', state })
    this.emit()
  }

  async clearDraft() {
    await this.db.drafts.delete('current')
    this.emit()
  }

  /* Méta */
  async getMeta<T = unknown>(key: string) {
    const rec = await this.db.meta.get(key)
    return rec?.value as T | undefined
  }

  async setMeta(key: string, value: unknown) {
    await this.db.meta.put({ key, value })
    this.emit()
  }

  /* Parcours préchargés */
  async seedPresetCourses() {
    // Une seule transaction : deux appels simultanés (StrictMode) sont mis en file par IndexedDB,
    // le second voit le drapeau déjà posé. Les identifiants fixes empêchent aussi tout doublon.
    const added = await this.db.transaction('rw', this.db.courses, this.db.rounds, this.db.meta, async () => {
      if ((await this.db.meta.get('presetCoursesSeeded'))?.value) return 0
      const empty = (await this.db.courses.count()) === 0 && (await this.db.rounds.count()) === 0
      let n = 0
      if (empty) {
        const createdAt = nowIso()
        await this.db.courses.bulkPut(PRESET_COURSES.map((c) => ({ ...c, createdAt, archived: false })))
        n = PRESET_COURSES.length
      }
      await this.db.meta.put({ key: 'presetCoursesSeeded', value: true })
      return n
    })
    if (added) this.emit()
    return added
  }

  /* Badges vus */
  async getSeenBadges() {
    const v = await this.getMeta<string[]>('seenBadges')
    return Array.isArray(v) ? v : null
  }

  async markBadgesSeen(ids: string[]) {
    const cur = (await this.getSeenBadges()) ?? []
    await this.setMeta('seenBadges', [...new Set([...cur, ...ids])])
  }

  /* Sauvegarde */
  async exportAll(): Promise<BackupFile> {
    const [courses, rounds] = await Promise.all([
      this.db.courses.toArray(),
      this.db.rounds.where('status').equals('complete').toArray(),
    ])
    return { app: BACKUP_APP_ID, version: BACKUP_VERSION, exportedAt: nowIso(), courses, rounds }
  }

  async replaceAll(data: Pick<BackupFile, 'courses' | 'rounds'>) {
    await this.db.transaction('rw', this.db.courses, this.db.rounds, this.db.drafts, async () => {
      await this.db.courses.clear()
      await this.db.rounds.clear()
      await this.db.drafts.clear()
      await this.db.courses.bulkPut(data.courses)
      await this.db.rounds.bulkPut(data.rounds)
    })
    this.emit()
  }
}

/** Instance utilisée par l'application. */
export const repo: Repository = new DexieRepository()
