import { useSearchParams } from 'react-router'
import { useRepoQuery } from '../hooks/useRepo'
import { ButtonLink, EmptyState, PageHeader } from '../components/ui'
import { RoundsTable } from '../components/RoundsTable'
import { seasons } from '../lib/stats'
import { seasonOf } from '../lib/format'
import { t } from '../i18n/fr'

export function Rounds() {
  const [params, setParams] = useSearchParams()
  const season = params.get('saison') ?? ''
  const courseId = params.get('parcours') ?? ''

  const data = useRepoQuery(async (r) => ({
    rounds: await r.listRounds(),
    courses: await r.listCourses({ includeArchived: true }),
  }))

  if (!data) return <p className="text-ink-2">{t.common.loading}</p>

  const setFilter = (key: string, value: string) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: true })
  }

  const filtered = data.rounds.filter(
    (r) => (!season || seasonOf(r.date) === Number(season)) && (!courseId || r.courseId === courseId),
  )
  const usedCourses = data.courses.filter((c) => data.rounds.some((r) => r.courseId === c.id))

  return (
    <>
      <PageHeader
        title={t.rounds.title}
        subtitle={t.rounds.subtitle}
        actions={
          <ButtonLink to="/nouvelle-partie" variant="cta" icon="plus">
            {t.home.newRound}
          </ButtonLink>
        }
      />

      {data.rounds.length === 0 ? (
        <EmptyState
          icon="rounds"
          title={t.rounds.emptyTitle}
          text={t.rounds.empty}
          action={
            <ButtonLink to="/nouvelle-partie" variant="cta" icon="plus">
              {t.home.newRound}
            </ButtonLink>
          }
        />
      ) : (
        <>
          <div className="mb-4 flex flex-wrap items-end gap-4">
            <div>
              <label htmlFor="f-season" className="field-label">
                {t.rounds.filterSeason}
              </label>
              <select
                id="f-season"
                className="input w-auto min-w-48"
                value={season}
                onChange={(e) => setFilter('saison', e.target.value)}
              >
                <option value="">{t.rounds.allSeasons}</option>
                {seasons(data.rounds).map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="f-course" className="field-label">
                {t.rounds.filterCourse}
              </label>
              <select
                id="f-course"
                className="input w-auto min-w-64"
                value={courseId}
                onChange={(e) => setFilter('parcours', e.target.value)}
              >
                <option value="">{t.rounds.allCourses}</option>
                {usedCourses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <p className="ml-auto pb-2 font-semibold text-ink-2">{t.rounds.count(filtered.length)}</p>
          </div>
          {filtered.length ? (
            <RoundsTable rounds={filtered} sortable />
          ) : (
            <EmptyState icon="rounds" text={t.rounds.emptyFiltered} />
          )}
        </>
      )}
    </>
  )
}
