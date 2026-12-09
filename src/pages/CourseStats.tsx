import { useMemo } from 'react'
import { useParams, useSearchParams } from 'react-router'
import { useRepoQuery } from '../hooks/useRepo'
import { ButtonLink, EmptyState, PageHeader } from '../components/ui'
import { RoundsTable } from '../components/RoundsTable'
import { ChartPending, HoleStrip, MiniCard, ScoreKpiRow, SectionCard, StatsFilters, vsParTone } from '../components/stats'
import ScoreChart from '../components/charts/ScoreChart'
import {
  availableFormats,
  courseHoleStats,
  formatKpis,
  kpis,
  MIN_ROUNDS_FOR_CHART,
  resolveFormat,
  scoreSeries,
  seasons,
  type CourseHoleRow,
  type ScoreFormat,
} from '../lib/stats'
import { formatDecimal, formatVsParDecimal, seasonOf } from '../lib/format'
import { t } from '../i18n/fr'

const ALL = 'toutes'

/** Statistiques d'un parcours : /parcours/:id/stats (chargée à la demande). */
export function CourseStats() {
  const { id = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const season = params.get('saison') ?? ALL
  const requestedFormat = params.get('format')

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
    // Parcours de 9 trous : format 9 seulement. Parcours de 18 : même règle que Statistiques.
    const is18 = data.course.holeCount === 18
    const format: ScoreFormat = is18 ? resolveFormat(rounds, requestedFormat) : '9'
    return {
      rounds,
      format,
      formats: is18 ? availableFormats(rounds) : [],
      k: kpis(rounds),
      fk: formatKpis(rounds, format),
      holes,
      series: scoreSeries(rounds, format),
      best: pickBy((a, b) => a.avgVsPar! < b.avgVsPar!),
      worst: pickBy((a, b) => a.avgVsPar! > b.avgVsPar!),
    }
  }, [data, season, requestedFormat])

  if (!data) return <p className="text-ink-2">{t.common.loading}</p>
  if (!data.course || !view) return <p className="text-ink-2">{t.common.notFound}</p>

  const { course } = data
  const { k, fk, format } = view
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
          formats={view.formats}
          format={format}
          onFormat={(f) => {
            const next = new URLSearchParams(params)
            next.set('format', f)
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
          <ScoreKpiRow roundsPlayed={k.roundsPlayed} holesPlayed={k.holesPlayed} k={fk} />

          <SectionCard title={t.stats.holeStripTitle} subtitle={t.stats.holeStripSubtitle}>
            {hasHoleData ? <HoleStrip holes={view.holes} /> : <p className="text-ink-2">{t.stats.holeStripEmpty}</p>}
          </SectionCard>

          {hasHoleData && (
            <div className="grid gap-4 sm:grid-cols-2">
              <MiniCard title={t.stats.bestHole} icon="sparkle" rows={holeRows(view.best)} footer={holeFooter(view.best)} />
              <MiniCard title={t.stats.worstHole} icon="alert" rows={holeRows(view.worst)} footer={holeFooter(view.worst)} />
            </div>
          )}

          <SectionCard title={t.stats.evolutionTitle} subtitle={t.stats.evolutionSubtitleFor(format)}>
            {view.series.length >= MIN_ROUNDS_FOR_CHART ? (
              <ScoreChart data={view.series} />
            ) : (
              <ChartPending count={view.series.length} />
            )}
          </SectionCard>

          <section>
            <h2 className="mb-3 text-2xl font-bold">{t.stats.courseRounds}</h2>
            <RoundsTable rounds={view.rounds} sortable hideCourse />
          </section>
        </div>
      )}
    </>
  )
}
