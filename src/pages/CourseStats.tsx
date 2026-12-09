import { useMemo } from 'react'
import { useParams, useSearchParams } from 'react-router'
import { useRepoQuery } from '../hooks/useRepo'
import { ButtonLink, EmptyState, PageHeader, Stat } from '../components/ui'
import { RoundsTable } from '../components/RoundsTable'
import { HoleStrip, MiniCard, SectionCard, StatsFilters, vsParTone } from '../components/stats'
import ScoreChart from '../components/charts/ScoreChart'
import { courseHoleStats, courseStats, kpis, scoreSeries, seasons, type CourseHoleRow } from '../lib/stats'
import { formatDecimal, formatVsParDecimal, seasonOf } from '../lib/format'
import { t } from '../i18n/fr'

const ALL = 'toutes'

/** Statistiques d'un parcours : /parcours/:id/stats (chargée à la demande). */
export function CourseStats() {
  const { id = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const season = params.get('saison') ?? ALL

  const data = useRepoQuery(
    async (r) => ({
      course: (await r.getCourse(id)) ?? null,
      rounds: (await r.listRounds()).filter((x) => x.courseId === id),
    }),
    [id],
  )

  const view = useMemo(() => {
    if (!data?.course) return null
    const rounds = season === ALL ? data.rounds : data.rounds.filter((r) => seasonOf(r.date) === Number(season))
    const holes = courseHoleStats(rounds, data.course)
    const played = holes.filter((h) => h.attempts > 0 && h.avgVsPar !== null)
    const pickBy = (cmp: (a: CourseHoleRow, b: CourseHoleRow) => boolean) =>
      played.length ? played.reduce((a, b) => (cmp(b, a) ? b : a)) : null
    return {
      rounds,
      k: kpis(rounds),
      row: courseStats(rounds, [data.course])[0] ?? null,
      holes,
      series: data.course.holeCount === 18 ? scoreSeries(rounds) : [],
      best: pickBy((a, b) => a.avgVsPar! < b.avgVsPar!),
      worst: pickBy((a, b) => a.avgVsPar! > b.avgVsPar!),
    }
  }, [data, season])

  if (!data) return <p className="text-ink-2">{t.common.loading}</p>
  if (!data.course || !view) return <p className="text-ink-2">{t.common.notFound}</p>

  const { course } = data
  const { k, row } = view
  const is18 = course.holeCount === 18
  const years = seasons(data.rounds)
  const hasHoleData = view.holes.some((h) => h.attempts > 0)

  const holeRows = (h: CourseHoleRow | null) =>
    h
      ? [
          {
            label: t.stats.holeLabel(h.hole),
            value: formatVsParDecimal(h.avgVsPar),
            valueClass: vsParTone(h.avgVsPar),
          },
        ]
      : []
  const holeFooter = (h: CourseHoleRow | null) =>
    h ? t.stats.holeFooter(h.par, formatDecimal(h.avgScore), h.attempts) : undefined

  return (
    <>
      <PageHeader
        title={t.stats.courseTitle(course.name)}
        subtitle={`${t.stats.courseSubtitle} · ${t.common.holes(course.holeCount)} · ${t.common.par} ${course.pars.reduce((a, b) => a + b, 0)}`}
        back="/statistiques"
        actions={
          <ButtonLink to={`/parcours/${course.id}`} variant="secondary" icon="edit">
            {t.common.edit}
          </ButtonLink>
        }
      />

      {data.rounds.length > 0 && (
        <StatsFilters
          seasons={years}
          season={season}
          onSeason={(v) => {
            const next = new URLSearchParams(params)
            if (v === ALL) next.delete('saison')
            else next.set('saison', v)
            setParams(next, { replace: true })
          }}
        />
      )}

      {view.rounds.length === 0 ? (
        <EmptyState
          icon="flag"
          title={t.stats.emptyFilteredTitle}
          text={data.rounds.length ? t.stats.emptyFilteredText : t.courses.roundsCount(0)}
          action={
            <ButtonLink to="/nouvelle-partie" variant="cta" icon="plus">
              {t.home.newRound}
            </ButtonLink>
          }
        />
      ) : (
        <div className="flex flex-col gap-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label={t.stats.kpiRounds} value={k.roundsPlayed} hint={t.stats.kpiHoles(k.holesPlayed)} />
            <Stat
              label={is18 ? t.stats.kpiAvg18 : t.stats.kpiAvg9}
              value={formatDecimal(row?.avg ?? null)}
              hint={is18 ? t.stats.avg18Note : undefined}
            />
            <Stat label={is18 ? t.stats.kpiBest18 : t.stats.kpiBest9} value={row?.best ?? t.stats.none} />
            <Stat
              label={t.stats.courseVsParHole}
              value={
                <span className={vsParTone(row?.avgVsParPerHole ?? null)}>
                  {formatVsParDecimal(row?.avgVsParPerHole ?? null, 2)}
                </span>
              }
            />
          </div>

          <SectionCard title={t.stats.holeStripTitle} subtitle={t.stats.holeStripSubtitle}>
            {hasHoleData ? <HoleStrip holes={view.holes} /> : <p className="text-ink-2">{t.stats.holeStripEmpty}</p>}
          </SectionCard>

          {hasHoleData && (
            <div className="grid gap-4 sm:grid-cols-2">
              <MiniCard title={t.stats.bestHole} icon="sparkle" rows={holeRows(view.best)} footer={holeFooter(view.best)} />
              <MiniCard title={t.stats.worstHole} icon="alert" rows={holeRows(view.worst)} footer={holeFooter(view.worst)} />
            </div>
          )}

          {view.series.length > 1 && (
            <SectionCard title={t.stats.evolutionTitle} subtitle={t.stats.evolutionSubtitle}>
              <ScoreChart data={view.series} />
            </SectionCard>
          )}

          <section>
            <h2 className="mb-3 text-2xl font-bold">{t.stats.courseRounds}</h2>
            <RoundsTable rounds={view.rounds} sortable hideCourse />
          </section>
        </div>
      )}
    </>
  )
}
