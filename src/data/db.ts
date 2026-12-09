import Dexie, { type Table } from 'dexie'

/* ------------------------------------------------------------------ */
/* Modèle de données                                                   */
/* ------------------------------------------------------------------ */

export type HoleCount = 9 | 18

export interface Course {
  id: string
  name: string
  holeCount: HoleCount
  /** Longueur = holeCount, chaque valeur entre 3 et 6. */
  pars: number[]
  notes?: string
  createdAt: string
  archived: boolean
}

/** '18' et '9' = parcours complet; 'front9' = aller (1–9); 'back9' = retour (10–18). */
export type HolesPlayed = '18' | 'front9' | 'back9' | '9'
export type EntryMode = 'holes' | 'total'
export type Weather = 'soleil' | 'nuageux' | 'pluie' | 'vent' | 'chaud' | 'froid'
export type RoundStatus = 'draft' | 'complete'

export interface Round {
  id: string
  courseId: string
  courseNameSnapshot: string
  /** Date ISO (AAAA-MM-JJ). */
  date: string
  holesPlayed: HolesPlayed
  /** Pars des trous joués (9 ou 18 valeurs). */
  parsSnapshot: number[]
  entryMode: EntryMode
  /** Une valeur par trou joué; null = trou non joué / non saisi. */
  scores: (number | null)[]
  putts?: (number | null)[]
  /** Mode « total » seulement. */
  totalScore?: number
  totalPutts?: number
  shortened: boolean
  partners?: string[]
  weather?: Weather
  /** 1 à 5 */
  mood?: number
  notes?: string
  status: RoundStatus
  createdAt: string
  updatedAt: string
}

/** État du formulaire de saisie en cours (un seul brouillon à la fois). */
export interface DraftState {
  /** Si on modifie une partie existante. */
  editingRoundId?: string
  courseId: string
  date: string
  holesPlayed: HolesPlayed
  /** Pars des trous joués au moment de la saisie. */
  parsSnapshot: number[]
  entryMode: EntryMode
  scores: (number | null)[]
  putts: (number | null)[]
  showPutts: boolean
  totalScore: number | null
  totalPutts: number | null
  partners: string[]
  weather?: Weather
  mood?: number
  notes: string
  updatedAt: string
}

export interface DraftRecord {
  id: 'current'
  state: DraftState
}

export interface MetaRecord {
  key: string
  value: unknown
}

/* ------------------------------------------------------------------ */
/* Base Dexie — importée UNIQUEMENT par repository.ts                  */
/* ------------------------------------------------------------------ */

export class GolfDB extends Dexie {
  courses!: Table<Course, string>
  rounds!: Table<Round, string>
  drafts!: Table<DraftRecord, string>
  meta!: Table<MetaRecord, string>

  constructor(name = 'golf-tracker') {
    super(name)
    this.version(1).stores({
      courses: 'id, name, archived, createdAt',
      rounds: 'id, courseId, date, status, updatedAt',
      drafts: 'id',
      meta: 'key',
    })
  }
}
