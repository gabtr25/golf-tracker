import { useMemo } from 'react'
import { useSearchParams } from 'react-router'
import { useRepoQuery } from '../hooks/useRepo'
import { Button, ButtonLink, EmptyState, PageHeader } from '../components/ui'
import {
  ChartPending,
  CourseStatsTable,
  MiniCard,
  ResultsBar,
  ScoreKpiRow,
  SectionCard,
  StatsFilters,
  vsParTone,
} from '../components/stats'
import ScoreChart from '../components/charts/ScoreChart'
import SeasonChart from '../components/charts/SeasonChart'
import {
  availableFormats,
  byParType,
  courseStats,
  defaultSeason,
  formatKpis,
  frontVsBack,
  happyPlace,
  hasPuttData,
  holeResultDistribution,
  kpis,
  MIN_ROUNDS_FOR_CHART,
  nemesisCourse,
  nemesisHole,
  favoriteHole,
  putting,
  resolveFormat,
  scoreSeries,
  seasonComparison,
  seasons,
} from '../lib/stats'
import { formatDecimal, formatPct, formatVsParDecimal, seasonOf } from '../lib/format'
import { t } from '../i18n/fr'

const ALL = 'toutes'

/** Colonnes de la rangée de petites cartes selon leur nombre. */
const GRID_COLS: Record<number, string> = { 0: '', 1: '', 2: 'sm:grid-cols-2', 3: 'sm:grid-cols-2 lg:grid-cols-3' }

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
  const requestedFormat = params.get('format')

  const view = useMemo(() => {
    if (!data) return null
    const bySeason = season === ALL ? data.rounds : data.rounds.filter((r) => seasonOf(r.date) === Number(season))
    const filtered = courseId ? bySeason.filter((r) => r.courseId === courseId) : bySeason
    // Badges calculés sur tous les parcours de la saison, pour rester stables quand on filtre un parcours.
    const allCourseRows = courseStats(bySeason, data.courses)
    // Format : celui de l'URL s'il a des parties, sinon celui qui en a le plus (égalité ⇒ 18).
    const format = resolveFormat(filtered, requestedFormat)
    return {
      filtered,
      format,
      formats: availableFormats(filtered),
      k: kpis(filtered),
      fk: formatKpis(filtered, format),
      series: scoreSeries(filtered, format),
      bySeasons: seasonComparison(filtered, format),
      hasPutts: hasPuttData(filtered),
      dist: holeResultDistribution(filtered),
      parTypes: byParType(filtered),
      halves: frontVsBack(filtered),
      putts: putting(filtered),
      nHole: nemesisHole(filtered, data.courses),
      fHole: favoriteHole(filtered, data.courses),
      courseRows: courseId ? allCourseRows.filter((c) => c.courseId === courseId) : allCourseRows,
      happy: happyPlace(allCourseRows),
      nemesis: nemesisCourse(allCourseRows),
    }
  }, [data, season, courseId, requestedFormat])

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
      formats={view.formats}
      format={view.format}
      onFormat={(f) => setFilter('format', f)}
    />
  )

  const { k, fk, format, dist, halves, putts } = view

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
            <Button
              variant="primary"
              onClick={() =>
                setParams(new URLSearchParams({ saison: ALL }), {
                  replace: true,
                })
              }
            >
              {t.stats.resetFilters}
            </Button>
          }
        />
      </>
    )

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
        {/* KPI : 4 tuiles, une rangée sur grand écran */}
        <ScoreKpiRow roundsPlayed={k.roundsPlayed} holesPlayed={k.holesPlayed} k={fk} />

        {/* Évolution */}
        <SectionCard title={t.stats.evolutionTitle} subtitle={t.stats.evolutionSubtitleFor(format)}>
          {view.series.length >= MIN_ROUNDS_FOR_CHART ? (
            <ScoreChart data={view.series} />
          ) : (
            <ChartPending count={view.series.length} />
          )}
        </SectionCard>

        {/* Saison par saison */}
        {season === ALL && view.bySeasons.filter((s) => s.avg !== null).length >= 2 && (
          <SectionCard title={t.stats.seasonsTitle} subtitle={t.stats.seasonsSubtitle(format)}>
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

        {/* Petites cartes : colonnes selon le nombre de cartes (jamais de trou dans la rangée) */}
        {(hasHoleData || view.hasPutts) && (
          <div className={`grid gap-4 ${GRID_COLS[(hasHoleData ? 2 : 0) + (view.hasPutts ? 1 : 0)]}`}>
            {hasHoleData && (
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
            )}
            {hasHoleData && (
              <MiniCard
                title={t.stats.frontBackTitle}
                icon="rounds"
                rows={[
                  {
                    label: t.stats.front,
                    value: formatVsParDecimal(halves.aller.avgVsPar),
                    valueClass: vsParTone(halves.aller.avgVsPar),
                  },
                  {
                    label: t.stats.back,
                    value: formatVsParDecimal(halves.retour.avgVsPar),
                    valueClass: vsParTone(halves.retour.avgVsPar),
                  },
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
            )}
            {view.hasPutts && (
              <MiniCard
                title={t.stats.puttingTitle}
                icon="flag"
                rows={[
                  ...(fk.avgPutts !== null
                    ? [
                        {
                          label: t.stats.puttsPerRound,
                          value: formatDecimal(fk.avgPutts),
                        },
                      ]
                    : []),
                  ...(putts.holes
                    ? [
                        {
                          label: t.stats.puttsPerHole,
                          value: formatDecimal(putts.avgPerHole, 2),
                        },
                        {
                          label: t.stats.onePutt,
                          value: formatPct(putts.onePuttPct),
                        },
                        {
                          label: t.stats.threePutts,
                          value: putts.threePuttPlus,
                        },
                      ]
                    : []),
                ]}
                footer={fk.avgPutts === null && !putts.holes ? t.stats.noPuttData : undefined}
              />
            )}
          </div>
        )}

        {/* Trou le plus coriace et trou fétiche, côte à côte (seul : toute la largeur) */}
        {hasHoleData && (
          <div className={`grid gap-4 ${view.fHole ? 'sm:grid-cols-2' : ''}`}>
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
              {view.fHole && (
                <MiniCard
                  title={t.stats.favoriteHoleTitle}
                  icon="sparkle"
                  accent="birdie"
                  rows={[
                    {
                      label: t.stats.nemesisHoleText(view.fHole.courseName, view.fHole.hole),
                      value: formatVsParDecimal(view.fHole.avgVsPar),
                      valueClass: 'text-birdie',
                    },
                  ]}
                  footer={t.stats.nemesisHoleDetail(formatDecimal(view.fHole.avgScore), view.fHole.par)}
                />
              )}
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
