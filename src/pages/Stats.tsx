import { useMemo } from 'react'
import { useSearchParams } from 'react-router'
import { useRepoQuery } from '../hooks/useRepo'
import { Button, ButtonLink, EmptyState, PageHeader, Stat } from '../components/ui'
import { CourseStatsTable, MiniCard, ResultsBar, SectionCard, StatsFilters, vsParTone } from '../components/stats'
import ScoreChart from '../components/charts/ScoreChart'
import SeasonChart from '../components/charts/SeasonChart'
import {
  byParType,
  courseStats,
  defaultSeason,
  frontVsBack,
  happyPlace,
  holeResultDistribution,
  kpis,
  nemesisCourse,
  nemesisHole,
  putting,
  scoreSeries,
  seasonComparison,
  seasons,
} from '../lib/stats'
import { formatDecimal, formatPct, formatVsParDecimal, seasonOf } from '../lib/format'
import { t } from '../i18n/fr'

const ALL = 'toutes'

/** Page Statistiques (chargée à la demande avec Recharts). */
export function Stats() {
  const [params, setParams] = useSearchParams()
  const data = useRepoQuery(async (r) => ({
    rounds: await r.listRounds(),
    courses: await r.listCourses({ includeArchived: true }),
  }))

  const years = useMemo(() => (data ? seasons(data.rounds) : []), [data])
  const season = params.get('saison') ?? (data ? String(defaultSeason(data.rounds)) : ALL)
  const courseId = params.get('parcours') ?? ''

  const view = useMemo(() => {
    if (!data) return null
    const bySeason = season === ALL ? data.rounds : data.rounds.filter((r) => seasonOf(r.date) === Number(season))
    const filtered = courseId ? bySeason.filter((r) => r.courseId === courseId) : bySeason
    // Badges calculés sur tous les parcours de la saison, pour rester stables quand on filtre un parcours.
    const allCourseRows = courseStats(bySeason, data.courses)
    return {
      filtered,
      k: kpis(filtered),
      series: scoreSeries(filtered),
      bySeasons: seasonComparison(filtered),
      dist: holeResultDistribution(filtered),
      parTypes: byParType(filtered),
      halves: frontVsBack(filtered),
      putts: putting(filtered),
      nHole: nemesisHole(filtered, data.courses),
      courseRows: courseId ? allCourseRows.filter((c) => c.courseId === courseId) : allCourseRows,
      happy: happyPlace(allCourseRows),
      nemesis: nemesisCourse(allCourseRows),
    }
  }, [data, season, courseId])

  if (!data || !view) return <p className="text-ink-2">{t.common.loading}</p>

  const setFilter = (key: string, value: string) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: true })
  }

  const header = <PageHeader title={t.stats.title} subtitle={t.stats.subtitle} />

  if (data.rounds.length === 0)
    return (
      <>
        {header}
        <EmptyState
          icon="stats"
          title={t.stats.noRoundsTitle}
          text={t.stats.noRoundsText}
          action={
            <ButtonLink to="/nouvelle-partie" variant="cta" icon="plus">
              {t.home.newRound}
            </ButtonLink>
          }
        />
      </>
    )

  const usedCourses = data.courses.filter((c) => data.rounds.some((r) => r.courseId === c.id))
  const filters = (
    <StatsFilters
      seasons={years}
      season={season}
      onSeason={(v) => setFilter('saison', v)}
      courses={usedCourses}
      courseId={courseId}
      onCourse={(v) => setFilter('parcours', v)}
    />
  )

  const { k, dist, halves, putts } = view

  if (view.filtered.length === 0)
    return (
      <>
        {header}
        {filters}
        <EmptyState
          icon="stats"
          title={t.stats.emptyFilteredTitle}
          text={t.stats.emptyFilteredText}
          action={
            <Button variant="primary" onClick={() => setParams(new URLSearchParams({ saison: ALL }), { replace: true })}>
              {t.stats.resetFilters}
            </Button>
          }
        />
      </>
    )

  const show9 = k.rounds9 > 0
  const hasHoleData = dist.total > 0
  const halvesDiff =
    halves.aller.avgVsPar !== null && halves.retour.avgVsPar !== null
      ? halves.retour.avgVsPar - halves.aller.avgVsPar
      : null

  return (
    <>
      {header}
      {filters}

      <div className="flex flex-col gap-6">
        {/* KPI */}
        <div className={`grid gap-4 sm:grid-cols-2 ${show9 ? 'lg:grid-cols-3' : 'lg:grid-cols-4'}`}>
          <Stat label={t.stats.kpiRounds} value={k.roundsPlayed} hint={t.stats.kpiHoles(k.holesPlayed)} />
          <Stat label={t.stats.kpiAvg18} value={formatDecimal(k.avg18)} hint={t.stats.avg18Note} />
          <Stat label={t.stats.kpiBest18} value={k.best18 ?? t.stats.none} />
          {show9 && <Stat label={t.stats.kpiAvg9} value={formatDecimal(k.avg9)} />}
          {show9 && <Stat label={t.stats.kpiBest9} value={k.best9 ?? t.stats.none} />}
          <Stat label={t.stats.kpiPutts} value={formatDecimal(k.avgPutts18)} hint={t.stats.puttsNote} />
        </div>

        {/* Évolution */}
        <SectionCard title={t.stats.evolutionTitle} subtitle={t.stats.evolutionSubtitle}>
          {view.series.length ? (
            <ScoreChart data={view.series} />
          ) : (
            <p className="text-ink-2">{t.stats.evolutionEmpty}</p>
          )}
        </SectionCard>

        {/* Saison par saison */}
        {season === ALL && view.bySeasons.filter((s) => s.avg18 !== null).length >= 2 && (
          <SectionCard title={t.stats.seasonsTitle} subtitle={t.stats.seasonsSubtitle}>
            <SeasonChart data={view.bySeasons} />
          </SectionCard>
        )}

        {/* Résultats par trou */}
        <SectionCard
          title={t.stats.resultsTitle}
          subtitle={hasHoleData ? t.stats.resultsSubtitle(dist.total) : undefined}
        >
          {hasHoleData ? <ResultsBar dist={dist} /> : <p className="text-ink-2">{t.stats.noHoleData}</p>}
        </SectionCard>

        {hasHoleData && (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MiniCard
              title={t.stats.parTypeTitle}
              icon="flag"
              rows={view.parTypes.map((p) => ({
                label: t.stats.parTypeLabel(p.par),
                value: formatVsParDecimal(p.avgVsPar),
                valueClass: vsParTone(p.avgVsPar),
              }))}
              footer={t.stats.perHole}
            />
            <MiniCard
              title={t.stats.frontBackTitle}
              icon="rounds"
              rows={[
                { label: t.stats.front, value: formatVsParDecimal(halves.aller.avgVsPar), valueClass: vsParTone(halves.aller.avgVsPar) },
                { label: t.stats.back, value: formatVsParDecimal(halves.retour.avgVsPar), valueClass: vsParTone(halves.retour.avgVsPar) },
              ]}
              footer={
                halvesDiff === null
                  ? t.stats.perHole
                  : Math.abs(halvesDiff) < 0.05
                    ? t.stats.sameHalves
                    : halvesDiff > 0
                      ? t.stats.frontBetter
                      : t.stats.backBetter
              }
            />
            <MiniCard
              title={t.stats.puttingTitle}
              icon="flag"
              rows={
                putts.holes
                  ? [
                      { label: t.stats.puttsPerHole, value: formatDecimal(putts.avgPerHole, 2) },
                      { label: t.stats.onePutt, value: formatPct(putts.onePuttPct) },
                      { label: t.stats.threePutts, value: putts.threePuttPlus },
                    ]
                  : []
              }
              footer={putts.holes ? undefined : t.stats.noPuttData}
            />
            <MiniCard
              title={t.stats.nemesisHoleTitle}
              icon="alert"
              rows={
                view.nHole
                  ? [
                      {
                        label: t.stats.nemesisHoleText(view.nHole.courseName, view.nHole.hole),
                        value: formatVsParDecimal(view.nHole.avgVsPar),
                        valueClass: vsParTone(view.nHole.avgVsPar),
                      },
                    ]
                  : []
              }
              footer={
                view.nHole
                  ? t.stats.nemesisHoleDetail(formatDecimal(view.nHole.avgScore), view.nHole.par)
                  : t.stats.nemesisHoleNone
              }
            />
          </div>
        )}

        {/* Par parcours */}
        <SectionCard title={t.stats.coursesTitle}>
          <CourseStatsTable rows={view.courseRows} happyId={view.happy?.courseId} nemesisId={view.nemesis?.courseId} />
          {(view.happy || view.nemesis) && <p className="mt-4 text-[0.92rem] text-ink-2">{t.stats.badgesHint}</p>}
        </SectionCard>
      </div>
    </>
  )
}
