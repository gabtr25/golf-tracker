import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { GolfDB } from './db'
import { DexieRepository } from './repository'
import { PRESET_COURSES } from './presetCourses'
import { buildDemoData, DEMO_TEST_ANCHOR } from './demo'

let n = 0
const fresh = () => new DexieRepository(new GolfDB(`seed-test-${n++}`))

describe('parcours préchargés : ensemencement', () => {
  it('base vide : ajoute les 16 parcours et pose le drapeau', async () => {
    const repo = fresh()
    expect(await repo.seedPresetCourses()).toBe(16)
    const courses = await repo.listCourses()
    expect(courses).toHaveLength(16)
    expect(courses.every((c) => !c.archived && c.createdAt)).toBe(true)
    expect(await repo.getMeta('presetCoursesSeeded')).toBe(true)
  })

  it('double montage (StrictMode) : deux appels simultanés, aucun doublon', async () => {
    const repo = fresh()
    const results = await Promise.all([repo.seedPresetCourses(), repo.seedPresetCourses()])
    expect(results.sort()).toEqual([0, 16])
    expect(await repo.listCourses()).toHaveLength(16)
  })

  it('deux instances sur la même base (deux onglets) : aucun doublon', async () => {
    const name = `seed-test-shared-${n++}`
    const a = new DexieRepository(new GolfDB(name))
    const b = new DexieRepository(new GolfDB(name))
    await Promise.all([a.seedPresetCourses(), b.seedPresetCourses()])
    expect(await a.listCourses()).toHaveLength(16)
  })

  it('ne revient jamais : parcours archivés ou supprimés restent ainsi', async () => {
    const repo = fresh()
    await repo.seedPresetCourses()
    await repo.setCourseArchived(PRESET_COURSES[0].id, true)
    await repo.deleteCourse(PRESET_COURSES[1].id)
    expect(await repo.seedPresetCourses()).toBe(0)
    const all = await repo.listCourses({ includeArchived: true })
    expect(all).toHaveLength(15)
    expect(all.find((c) => c.id === PRESET_COURSES[0].id)?.archived).toBe(true)
  })

  it('données existantes : rien n’est ajouté, mais le drapeau est posé', async () => {
    const repo = fresh()
    await repo.saveCourse({ name: 'Mon club', holeCount: 9, pars: Array(9).fill(4) })
    expect(await repo.seedPresetCourses()).toBe(0)
    expect(await repo.listCourses()).toHaveLength(1)
    expect(await repo.getMeta('presetCoursesSeeded')).toBe(true)
    // même si elle supprime tout ensuite, les parcours préchargés ne reviennent pas
    const [c] = await repo.listCourses()
    await repo.deleteCourse(c.id)
    expect(await repo.seedPresetCourses()).toBe(0)
    expect(await repo.listCourses()).toHaveLength(0)
  })

  it('import d’une sauvegarde / démo : aucun parcours préchargé mélangé', async () => {
    const repo = fresh()
    await repo.seedPresetCourses()
    await repo.replaceAll(buildDemoData({ anchor: DEMO_TEST_ANCHOR }))
    expect(await repo.seedPresetCourses()).toBe(0)
    const ids = (await repo.listCourses({ includeArchived: true })).map((c) => c.id)
    expect(ids).toHaveLength(4)
    expect(ids.some((id) => id.startsWith('preset-'))).toBe(false)
  })
})
