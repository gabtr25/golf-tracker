import { useEffect, useRef, useState } from 'react'
import type { HolesPlayed } from '../data/db'
import { classifyHole, type HoleResult } from '../lib/scoring'

export type Column =
  | { kind: 'hole'; index: number }
  | { kind: 'sub'; half: 'aller' | 'retour' }
  | { kind: 'total' }

/**
 * Colonnes de la carte, découpées en segments (une ou deux tables).
 * 18 trous : 1–9 · ALLER · 10–18 · RETOUR · TOTAL. 9 trous : 9 trous · TOTAL.
 */
export function cardSegments(holesPlayed: HolesPlayed, count: number, split: boolean): Column[][] {
  const holes = (from: number, to: number): Column[] =>
    Array.from({ length: to - from }, (_, k) => ({ kind: 'hole', index: from + k }))
  if (holesPlayed === '18' && count === 18) {
    const front: Column[] = [...holes(0, 9), { kind: 'sub', half: 'aller' }]
    const back: Column[] = [...holes(9, 18), { kind: 'sub', half: 'retour' }, { kind: 'total' }]
    return split ? [front, back] : [[...front, ...back]]
  }
  return [[...holes(0, count), { kind: 'total' }]]
}

export const resultClass: Record<HoleResult, string> = {
  eagle: 'cell-eagle',
  birdie: 'cell-birdie',
  par: 'cell-par',
  bogey: 'cell-bogey',
  double: 'cell-double',
}

export function cellResultClass(score: number | null | undefined, par: number): string {
  return score == null ? '' : resultClass[classifyHole(score, par)]
}

/** Classe de couleur pour un écart au par (sur-par en orange, sous-par en bleu). */
export function vsParClass(d: number | null): string {
  if (d === null) return 'text-ink-2'
  if (d > 0) return 'text-over'
  if (d < 0) return 'text-birdie'
  return 'text-green'
}

/** Largeur d'un élément, mise à jour au redimensionnement. */
export function useElementWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [width, setWidth] = useState(0)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver((entries) => setWidth(entries[0].contentRect.width))
    ro.observe(el)
    setWidth(el.getBoundingClientRect().width)
    return () => ro.disconnect()
  }, [])
  return [ref, width] as const
}

/** Largeurs fixes des colonnes (px) : libellé, trou, sous-total/total. */
export const COL_W = { label: 58, hole: 46, sum: 56 } as const

export function colWidth(c: Column): number {
  return c.kind === 'hole' ? COL_W.hole : COL_W.sum
}

/** Largeur minimale pour afficher les 18 trous sur une seule ligne (58 + 18×46 + 3×56). */
export const SINGLE_ROW_MIN_WIDTH = COL_W.label + 18 * COL_W.hole + 3 * COL_W.sum
