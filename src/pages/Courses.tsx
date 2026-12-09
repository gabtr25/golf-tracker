import { useState } from 'react'
import { Link } from 'react-router'
import { useRepoQuery } from '../hooks/useRepo'
import { Badge, ButtonLink, EmptyState, PageHeader, Toggle } from '../components/ui'
import { Icon } from '../components/Icon'
import { t } from '../i18n/fr'

export function Courses() {
  const [showArchived, setShowArchived] = useState(false)
  const data = useRepoQuery(async (r) => ({
    courses: await r.listCourses({ includeArchived: true }),
    counts: await r.countRoundsByCourse(),
  }))

  if (!data) return <p className="text-ink-2">{t.common.loading}</p>

  const hasArchived = data.courses.some((c) => c.archived)
  const visible = data.courses.filter((c) => showArchived || !c.archived)

  return (
    <>
      <PageHeader
        title={t.courses.title}
        subtitle={t.courses.subtitle}
        actions={
          <ButtonLink to="/parcours/nouveau" variant="primary" icon="plus">
            {t.courses.add}
          </ButtonLink>
        }
      />

      {data.courses.length === 0 ? (
        <EmptyState
          icon="flag"
          text={t.courses.empty}
          action={
            <ButtonLink to="/parcours/nouveau" variant="cta" icon="plus">
              {t.courses.add}
            </ButtonLink>
          }
        />
      ) : (
        <>
          {hasArchived && (
            <div className="mb-4">
              <Toggle checked={showArchived} onChange={setShowArchived} label={t.courses.showArchived} />
            </div>
          )}
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map((c) => {
              const par = c.pars.reduce((a, b) => a + b, 0)
              return (
                <li key={c.id} className={`card flex h-full flex-col ${c.archived ? 'opacity-70' : ''}`}>
                  <Link
                    to={`/parcours/${c.id}`}
                    className="flex flex-1 flex-col rounded-t-[18px] p-5 transition-colors hover:bg-green-soft/50"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <h2 className="text-xl leading-snug font-bold">{c.name}</h2>
                      <Icon name="edit" size={20} className="mt-1 shrink-0 text-ink-2" />
                    </div>
                    <div className="mt-auto flex flex-wrap items-center gap-2 pt-4">
                      <Badge tone="green">{t.common.holes(c.holeCount)}</Badge>
                      <Badge>{t.courses.totalPar(par)}</Badge>
                      {c.archived && <Badge tone="yellow">{t.courses.archivedBadge}</Badge>}
                    </div>
                  </Link>
                  <div className="flex items-center justify-between gap-3 border-t border-line px-5 py-2">
                    <span className="text-sm text-ink-2">{t.courses.roundsCount(data.counts[c.id] ?? 0)}</span>
                    {(data.counts[c.id] ?? 0) > 0 && (
                      <Link
                        to={`/parcours/${c.id}/stats`}
                        className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-green hover:underline"
                      >
                        <Icon name="stats" size={20} />
                        {t.stats.courseStatsLink}
                      </Link>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        </>
      )}
    </>
  )
}
