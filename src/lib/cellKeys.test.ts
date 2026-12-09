import { describe, expect, it } from 'vitest'
import { cellKey, type CellKeyOptions } from './cellKeys'

const score: CellKeyOptions = { min: 1, max: 19, emptyStart: 4, twoDigits: true }
const putts: CellKeyOptions = { min: 0, max: 9, emptyStart: 2, twoDigits: false }

describe('cellKey — scores', () => {
  it('2–9 inscrit et avance', () => {
    expect(cellKey('5', null, false, score)).toMatchObject({ value: 5, move: 'next', pending: false })
    expect(cellKey('9', 4, false, score)).toMatchObject({ value: 9, move: 'next' })
  })

  it('« 1 » attend un 2e chiffre', () => {
    const r = cellKey('1', null, false, score)
    expect(r).toMatchObject({ value: 1, move: 'none', pending: true })
    expect(cellKey('0', 1, true, score)).toMatchObject({ value: 10, move: 'next', pending: false })
    expect(cellKey('2', 1, true, score)).toMatchObject({ value: 12, move: 'next' })
  })

  it('« 1 » puis Tab/Entrée = trou d’un coup', () => {
    expect(cellKey('Tab', 1, true, score)).toMatchObject({ move: 'next', pending: false })
    expect(cellKey('Tab', 1, true, score).value).toBeUndefined()
    expect(cellKey('Enter', 1, true, score)).toMatchObject({ move: 'next', pending: false })
  })

  it('0 seul est ignoré', () => {
    expect(cellKey('0', null, false, score)).toMatchObject({ move: 'none' })
    expect(cellKey('0', null, false, score).value).toBeUndefined()
  })

  it('flèches', () => {
    expect(cellKey('ArrowUp', null, false, score).value).toBe(4)
    expect(cellKey('ArrowUp', 5, false, score).value).toBe(6)
    expect(cellKey('ArrowDown', 1, false, score).value).toBe(1)
    expect(cellKey('ArrowLeft', 5, false, score).move).toBe('prev')
    expect(cellKey('ArrowRight', 5, false, score).move).toBe('next')
    expect(cellKey('Tab', 5, false, score, true).move).toBe('prev')
  })

  it('retour arrière', () => {
    expect(cellKey('Backspace', 5, false, score)).toMatchObject({ value: null, move: 'none' })
    expect(cellKey('Backspace', null, false, score)).toMatchObject({ move: 'prev' })
    expect(cellKey('Backspace', null, false, score).value).toBeUndefined()
  })

  it('lettres bloquées, touches spéciales laissées passer', () => {
    expect(cellKey('a', null, false, score)).toMatchObject({ handled: true })
    expect(cellKey('a', null, false, score).value).toBeUndefined()
    expect(cellKey('Escape', null, false, score).handled).toBe(false)
  })
})

describe('cellKey — putts', () => {
  it('chaque chiffre avance, 0 permis', () => {
    expect(cellKey('1', null, false, putts)).toMatchObject({ value: 1, move: 'next', pending: false })
    expect(cellKey('0', null, false, putts)).toMatchObject({ value: 0, move: 'next' })
    expect(cellKey('ArrowUp', null, false, putts).value).toBe(2)
    expect(cellKey('ArrowDown', 0, false, putts).value).toBe(0)
  })
})
