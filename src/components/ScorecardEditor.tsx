import { forwardRef, useImperativeHandle, useRef, type KeyboardEvent } from 'react'
import type { HolesPlayed } from '../data/db'
import { holeNumber, subtotals } from '../lib/scoring'
import { cellKey, type CellKeyOptions } from '../lib/cellKeys'
import {
  cardSegments,
  cellResultClass,
  SINGLE_ROW_MIN_WIDTH,
  COL_W,
  colWidth,
  useElementWidth,
  type Column,
} from './scorecardLayout'
import { t } from '../i18n/fr'

type Row = 'score' | 'putts'

export interface ScorecardEditorHandle {
  focusFirst: () => void
  focusHole: (index: number) => void
}

interface Props {
  holesPlayed: HolesPlayed
  pars: number[]
  scores: (number | null)[]
  putts: (number | null)[]
  showPutts: boolean
  onScoresChange: (s: (number | null)[]) => void
  onPuttsChange: (p: (number | null)[]) => void
  /** Appelé quand la saisie au clavier dépasse la dernière case. */
  onComplete?: () => void
}

const SCORE_OPTS = (par: number): CellKeyOptions => ({ min: 1, max: 19, emptyStart: par, twoDigits: true })
const PUTT_OPTS: CellKeyOptions = { min: 0, max: 9, emptyStart: 2, twoDigits: false }

const sumEntered = (xs: (number | null)[]) => {
  const v = xs.filter((x): x is number => x !== null)
  return v.length ? v.reduce((a, b) => a + b, 0) : null
}

export const ScorecardEditor = forwardRef<ScorecardEditorHandle, Props>(function ScorecardEditor(
  { holesPlayed, pars, scores, putts, showPutts, onScoresChange, onPuttsChange, onComplete },
  ref,
) {
  const [wrapRef, width] = useElementWidth<HTMLDivElement>()
  const inputs = useRef<Record<Row, (HTMLInputElement | null)[]>>({ score: [], putts: [] })
  const pending = useRef<{ row: Row; index: number } | null>(null)
  const n = pars.length

  useImperativeHandle(ref, () => ({
    focusFirst: () => inputs.current.score[0]?.focus(),
    focusHole: (index: number) => inputs.current.score[Math.max(0, index)]?.focus(),
  }))

  const split = width > 0 && width < SINGLE_ROW_MIN_WIDTH
  const segments = cardSegments(holesPlayed, n, split)
  const subs = subtotals(scores, pars, holesPlayed)
  const puttSubs = subtotals(putts, pars, holesPlayed)

  const rowsOrder: Row[] = showPutts ? ['score', 'putts'] : ['score']

  /** Case suivante/précédente : le long de la ligne, puis la ligne suivante. */
  const neighbor = (row: Row, index: number, dir: 1 | -1): { row: Row; index: number } | null => {
    const ni = index + dir
    if (ni >= 0 && ni < n) return { row, index: ni }
    const ri = rowsOrder.indexOf(row) + dir
    if (ri < 0 || ri >= rowsOrder.length) return null
    return { row: rowsOrder[ri], index: dir === 1 ? 0 : n - 1 }
  }

  const focusCell = (c: { row: Row; index: number }) => {
    const el = inputs.current[c.row][c.index]
    el?.focus()
    el?.select()
  }

  const setValue = (row: Row, index: number, value: number | null) => {
    if (row === 'score') onScoresChange(scores.map((s, i) => (i === index ? value : s)))
    else onPuttsChange(putts.map((s, i) => (i === index ? value : s)))
  }

  const onKeyDown = (row: Row, index: number) => (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    const current = (row === 'score' ? scores : putts)[index] ?? null
    const isPending = pending.current?.row === row && pending.current.index === index
    const res = cellKey(e.key, current, isPending, row === 'score' ? SCORE_OPTS(pars[index]) : PUTT_OPTS, e.shiftKey)
    if (!res.handled) return

    pending.current = res.pending ? { row, index } : null
    if (res.value !== undefined) setValue(row, index, res.value)

    if (res.move === 'none') {
      e.preventDefault()
      return
    }
    const target = neighbor(row, index, res.move === 'next' ? 1 : -1)
    if (target) {
      e.preventDefault()
      focusCell(target)
    } else if (e.key !== 'Tab') {
      // Fin de la carte (saisie d'un chiffre ou Entrée) : on passe au bouton Enregistrer.
      e.preventDefault()
      if (res.move === 'next') onComplete?.()
    }
    // Tab sur la dernière case : comportement normal du navigateur (sortie de la carte).
  }

  /** Repli pour les claviers virtuels / coller : on lit simplement la valeur. */
  const onChange = (row: Row, index: number, raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 2)
    const max = row === 'score' ? 19 : 9
    const v = digits === '' ? null : Math.min(max, Number(digits))
    setValue(row, index, row === 'score' && v === 0 ? null : v)
  }

  const headCell = 'px-1 py-2 text-center text-[0.85rem] font-bold'
  const sumCell = 'bg-green-soft px-1 text-center font-display font-bold'

  const renderSegment = (cols: Column[], si: number) => (
    <div key={si} className="overflow-x-auto">
      <table className="w-full table-fixed border-separate border-spacing-0 text-ink">
        <colgroup>
          <col style={{ width: COL_W.label }} />
          {cols.map((c, k) => (
            <col key={k} style={{ width: colWidth(c) }} />
          ))}
        </colgroup>
        <tbody>
          {/* Trou */}
          <tr className="bg-green text-white">
            <th scope="row" className={`${headCell} rounded-tl-xl text-left pl-3`}>
              {t.entry.rowHole}
            </th>
            {cols.map((c, k) => (
              <th
                key={k}
                scope="col"
                className={`${headCell} ${c.kind === 'hole' ? '' : 'bg-green-dark px-0 text-[0.72rem] text-yellow'} ${
                  k === cols.length - 1 ? 'rounded-tr-xl' : ''
                }`}
              >
                {c.kind === 'hole'
                  ? holeNumber(holesPlayed, c.index)
                  : c.kind === 'sub'
                    ? c.half === 'aller'
                      ? t.entry.out
                      : t.entry.in
                    : t.entry.total}
              </th>
            ))}
          </tr>

          {/* Par */}
          <tr className="text-ink-2">
            <th scope="row" className="border-b border-line py-2 pl-3 text-left text-[0.9rem] font-semibold">
              {t.entry.rowPar}
            </th>
            {cols.map((c, k) => (
              <td
                key={k}
                className={`border-b border-line py-2 text-center font-semibold ${c.kind !== 'hole' ? sumCell + ' text-ink' : ''}`}
              >
                {c.kind === 'hole'
                  ? pars[c.index]
                  : c.kind === 'sub'
                    ? subs[c.half]?.par
                    : pars.reduce((a, b) => a + b, 0)}
              </td>
            ))}
          </tr>

          {/* Score + Putts */}
          {rowsOrder.map((row) => {
            const values = row === 'score' ? scores : putts
            const rowSubs = row === 'score' ? subs : puttSubs
            return (
              <tr key={row}>
                <th scope="row" className="py-1.5 pl-3 text-left text-[0.9rem] font-bold">
                  {row === 'score' ? t.entry.rowScore : t.entry.rowPutts}
                </th>
                {cols.map((c, k) => {
                  if (c.kind !== 'hole') {
                    const v = c.kind === 'sub' ? rowSubs[c.half]?.score ?? null : sumEntered(values)
                    return (
                      <td key={k} className={`${sumCell} text-xl ${c.kind === 'total' ? 'text-green' : ''}`}>
                        {v ?? '–'}
                      </td>
                    )
                  }
                  const i = c.index
                  const v = values[i] ?? null
                  const color = row === 'score' ? cellResultClass(v, pars[i]) : ''
                  return (
                    <td key={k} className="p-0.5 text-center">
                      <input
                        ref={(el) => {
                          inputs.current[row][i] = el
                        }}
                        type="text"
                        inputMode="numeric"
                        autoComplete="off"
                        aria-label={t.entry.cellLabel(
                          row === 'score' ? t.entry.rowScore : t.entry.rowPutts,
                          holeNumber(holesPlayed, i),
                        )}
                        value={v ?? ''}
                        onKeyDown={onKeyDown(row, i)}
                        onChange={(e) => onChange(row, i, e.target.value)}
                        onFocus={(e) => {
                          pending.current = null
                          e.target.select()
                        }}
                        className={`font-display h-12 w-full rounded-lg border-2 border-line bg-white text-center font-bold text-ink transition-colors focus:border-green focus:outline-none focus-visible:outline-3 focus-visible:outline-yellow ${
                          row === 'score' ? 'text-[1.4rem]' : 'h-11 text-lg'
                        } ${color}`}
                      />
                    </td>
                  )
                })}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )

  return (
    <div ref={wrapRef} className="flex flex-col gap-4">
      {segments.map(renderSegment)}
    </div>
  )
})
