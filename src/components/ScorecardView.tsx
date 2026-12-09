import type { Round } from '../data/db'
import { holeNumber, subtotals } from '../lib/scoring'
import {
  cardSegments,
  cellResultClass,
  COL_W,
  colWidth,
  SINGLE_ROW_MIN_WIDTH,
  useElementWidth,
} from './scorecardLayout'
import { t } from '../i18n/fr'

const sumEntered = (xs: (number | null)[]) => {
  const v = xs.filter((x): x is number => x !== null)
  return v.length ? v.reduce((a, b) => a + b, 0) : null
}

/** Carte de pointage en lecture seule, couleurs par résultat, trous non joués grisés. */
export function ScorecardView({ round }: { round: Round }) {
  const [ref, width] = useElementWidth<HTMLDivElement>()
  const pars = round.parsSnapshot
  const split = width > 0 && width < SINGLE_ROW_MIN_WIDTH
  const segments = cardSegments(round.holesPlayed, pars.length, split)
  const subs = subtotals(round.scores, pars, round.holesPlayed)
  const putts = round.putts?.some((p) => p !== null) ? round.putts : null
  const puttSubs = putts ? subtotals(putts, pars, round.holesPlayed) : null

  const head = 'px-1 py-2 text-center text-[0.85rem] font-bold'
  const sumCell = 'bg-green-soft text-center font-display font-bold'

  return (
    <div ref={ref} className="flex flex-col gap-4">
      {segments.map((cols, si) => (
        <div key={si} className="overflow-x-auto">
          <table className="w-full table-fixed border-separate border-spacing-0">
            <colgroup>
              <col style={{ width: COL_W.label }} />
              {cols.map((c, k) => (
                <col key={k} style={{ width: colWidth(c) }} />
              ))}
            </colgroup>
            <tbody>
              <tr className="bg-green text-white">
                <th scope="row" className={`${head} rounded-tl-xl pl-3 text-left`}>
                  {t.entry.rowHole}
                </th>
                {cols.map((c, k) => (
                  <th
                    key={k}
                    scope="col"
                    className={`${head} ${c.kind === 'hole' ? '' : 'bg-green-dark px-0 text-[0.72rem] text-yellow'} ${
                      k === cols.length - 1 ? 'rounded-tr-xl' : ''
                    }`}
                  >
                    {c.kind === 'hole'
                      ? holeNumber(round.holesPlayed, c.index)
                      : c.kind === 'sub'
                        ? c.half === 'aller'
                          ? t.entry.out
                          : t.entry.in
                        : t.entry.total}
                  </th>
                ))}
              </tr>
              <tr className="text-ink-2">
                <th scope="row" className="border-b border-line py-2 pl-3 text-left text-[0.9rem] font-semibold">
                  {t.entry.rowPar}
                </th>
                {cols.map((c, k) => (
                  <td
                    key={k}
                    className={`border-b border-line py-2 text-center font-semibold ${c.kind !== 'hole' ? sumCell + ' text-ink' : ''}`}
                  >
                    {c.kind === 'hole' ? pars[c.index] : c.kind === 'sub' ? subs[c.half]?.par : pars.reduce((a, b) => a + b, 0)}
                  </td>
                ))}
              </tr>
              <tr>
                <th scope="row" className="py-1.5 pl-3 text-left text-[0.9rem] font-bold">
                  {t.entry.rowScore}
                </th>
                {cols.map((c, k) => {
                  if (c.kind !== 'hole') {
                    const v = c.kind === 'sub' ? subs[c.half]?.score : sumEntered(round.scores)
                    return (
                      <td key={k} className={`${sumCell} text-xl ${c.kind === 'total' ? 'text-green' : ''}`}>
                        {v ?? '–'}
                      </td>
                    )
                  }
                  const s = round.scores[c.index]
                  return (
                    <td key={k} className="p-0.5">
                      {s == null ? (
                        <div
                          className="flex h-11 items-center justify-center rounded-lg bg-page text-ink-2/60"
                          title={t.rounds.notPlayed}
                          aria-label={t.rounds.notPlayed}
                        >
                          –
                        </div>
                      ) : (
                        <div
                          className={`font-display flex h-11 items-center justify-center rounded-lg border-2 border-transparent text-xl font-bold ${cellResultClass(s, pars[c.index])}`}
                        >
                          {s}
                        </div>
                      )}
                    </td>
                  )
                })}
              </tr>
              {putts && puttSubs && (
                <tr className="text-ink-2">
                  <th scope="row" className="py-1.5 pl-3 text-left text-[0.9rem] font-bold">
                    {t.entry.rowPutts}
                  </th>
                  {cols.map((c, k) => {
                    if (c.kind !== 'hole') {
                      const v = c.kind === 'sub' ? puttSubs[c.half]?.score : sumEntered(putts)
                      return (
                        <td key={k} className={`${sumCell} text-ink`}>
                          {v ?? '–'}
                        </td>
                      )
                    }
                    const p = putts[c.index]
                    return (
                      <td key={k} className={`py-2 text-center font-semibold ${p == null ? 'text-ink-2/50' : ''}`}>
                        {p ?? '–'}
                      </td>
                    )
                  })}
                </tr>
              )}
            </tbody>
          </table>
        </div>
      ))}
    </div>
  )
}
