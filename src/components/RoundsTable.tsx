import { useState } from 'react'
import { useNavigate } from 'react-router'
import type { Round } from '../data/db'
import { formatVsPar, roundTotal, vsPar } from '../lib/scoring'
import { formatDate } from '../lib/format'
import { vsParClass } from './scorecardLayout'
import { RoundBadges } from './RoundBadges'
import { Icon } from './Icon'
import { t } from '../i18n/fr'

type SortKey = 'date' | 'course' | 'holes' | 'score' | 'vsPar'

const holesSortValue = (r: Round) => (r.holesPlayed === '18' ? 18 : 9)

function compare(a: Round, b: Round, key: SortKey): number {
  switch (key) {
    case 'date':
      return a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt)
    case 'course':
      return a.courseNameSnapshot.localeCompare(b.courseNameSnapshot, 'fr-CA')
    case 'holes':
      return holesSortValue(a) - holesSortValue(b)
    case 'score':
      return (roundTotal(a) ?? 999) - (roundTotal(b) ?? 999)
    case 'vsPar':
      return (vsPar(a) ?? 999) - (vsPar(b) ?? 999)
  }
}

/** Tableau des parties. `sortable` : en-têtes cliquables (page Parties). */
export function RoundsTable({
  rounds,
  sortable = false,
  hideCourse = false,
}: {
  rounds: Round[]
  sortable?: boolean
  /** Masque la colonne Parcours (page d'un parcours). Les badges passent sous la date. */
  hideCourse?: boolean
}) {
  const navigate = useNavigate()
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: 'date', dir: -1 })

  const rows = sortable ? [...rounds].sort((a, b) => compare(a, b, sort.key) * sort.dir) : rounds

  const header = (key: SortKey, label: string, align: 'left' | 'right' = 'left') => {
    const active = sort.key === key
    const cls = `px-4 py-3 text-[0.9rem] font-bold text-ink-2 ${align === 'right' ? 'text-right' : 'text-left'}`
    if (!sortable)
      return (
        <th scope="col" className={cls}>
          {label}
        </th>
      )
    return (
      <th scope="col" className={cls} aria-sort={active ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'}>
        <button
          type="button"
          className={`inline-flex min-h-11 items-center gap-1 hover:text-green ${active ? 'text-green' : ''}`}
          onClick={() =>
            setSort((s) =>
              s.key === key ? { key, dir: s.dir === 1 ? -1 : 1 } : { key, dir: key === 'date' ? -1 : 1 },
            )
          }
          aria-label={t.rounds.sortBy(label)}
        >
          {label}
          {active && <Icon name={sort.dir === 1 ? 'chevronUp' : 'chevronDown'} size={16} />}
        </button>
      </th>
    )
  }

  return (
    <div className="card relative overflow-x-auto">
      <table className="w-full border-collapse">
        <thead className="border-b border-line bg-page/60">
          <tr>
            {header('date', t.rounds.colDate)}
            {!hideCourse && header('course', t.rounds.colCourse)}
            {header('holes', t.rounds.colHoles)}
            {header('score', t.rounds.colScore, 'right')}
            {header('vsPar', t.rounds.colVsPar, 'right')}
            <th scope="col" className="w-10">
              <span className="sr-only">{t.common.edit}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const d = vsPar(r)
            return (
              <tr
                key={r.id}
                className="cursor-pointer border-b border-line last:border-b-0 hover:bg-green-soft/60"
                onClick={() => navigate(`/parties/${r.id}`)}
              >
                <td className="px-4 py-3 whitespace-nowrap">
                  {/* Lien réel pour le clavier et les lecteurs d'écran */}
                  <a
                    href={`#/parties/${r.id}`}
                    className="font-semibold text-ink hover:underline"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {formatDate(r.date)}
                  </a>
                  {hideCourse && (
                    <div className="mt-1 flex flex-wrap gap-1.5 empty:hidden">
                      <RoundBadges round={r} />
                    </div>
                  )}
                </td>
                {!hideCourse && (
                  <td className="px-4 py-3">
                    <div className="font-medium">{r.courseNameSnapshot}</div>
                    <div className="mt-1 flex flex-wrap gap-1.5 empty:hidden">
                      <RoundBadges round={r} />
                    </div>
                  </td>
                )}
                <td className="px-4 py-3 text-ink-2">{t.rounds.holesLabel[r.holesPlayed]}</td>
                <td className="font-display px-4 py-3 text-right text-xl font-bold">{roundTotal(r) ?? '–'}</td>
                <td className={`font-display px-4 py-3 text-right text-lg font-bold ${vsParClass(d)}`}>
                  {formatVsPar(d)}
                </td>
                <td className="pr-3 text-ink-2">
                  <Icon name="chevronRight" size={20} />
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
