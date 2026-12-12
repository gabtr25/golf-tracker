import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import type { Course } from '../data/db'
import { MIN_ROUNDS_FOR_CHART } from '../lib/stats'
import type { CourseHoleRow, CourseStatsRow, Distribution, FormatKpis, ScoreFormat } from '../lib/stats'
import { formatDate, formatDecimal, formatPct, formatVsParDecimal } from '../lib/format'
import { Badge, Stat } from './ui'
import { Icon } from './Icon'
import { t } from '../i18n/fr'

/* ------------------------------------------------------------------ */
/* Filtres                                                             */
/* ------------------------------------------------------------------ */

export function StatsFilters({
  seasons,
  season,
  onSeason,
  courses,
  courseId,
  onCourse,
  formats,
  format,
  onFormat,
}: {
  seasons: number[]
  season: string
  onSeason: (v: string) => void
  courses?: Course[]
  courseId?: string
  onCourse?: (v: string) => void
  /** Formats proposés : le sélecteur n'apparaît que s'il y en a deux. */
  formats?: ScoreFormat[]
  format?: ScoreFormat
  onFormat?: (f: ScoreFormat) => void
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end gap-4">
      <div>
        <label htmlFor="st-season" className="field-label">
          {t.stats.filterSeason}
        </label>
        <select id="st-season" className="input w-auto min-w-40" value={season} onChange={(e) => onSeason(e.target.value)}>
          {seasons.map((y) => (
            <option key={y} value={String(y)}>
              {y}
            </option>
          ))}
          <option value="toutes">{t.stats.allSeasons}</option>
        </select>
      </div>
      {courses && onCourse && (
        <div className="min-w-0 flex-1 sm:flex-none">
          <label htmlFor="st-course" className="field-label">
            {t.stats.filterCourse}
          </label>
          <select
            id="st-course"
            className="input w-full sm:w-auto sm:min-w-72"
            value={courseId ?? ''}
            onChange={(e) => onCourse(e.target.value)}
          >
            <option value="">{t.stats.allCourses}</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      )}
      {formats && formats.length > 1 && format && onFormat && (
        <FormatSwitch formats={formats} value={format} onChange={onFormat} />
      )}
    </div>
  )
}

/** Sélecteur segmenté « 18 trous | 9 trous » (boutons radio natifs : flèches du clavier incluses). */
export function FormatSwitch({
  formats,
  value,
  onChange,
}: {
  formats: ScoreFormat[]
  value: ScoreFormat
  onChange: (f: ScoreFormat) => void
}) {
  const id = useId()
  return (
    <div>
      <span id={`${id}-label`} className="field-label">
        {t.stats.filterFormat}
      </span>
      <div role="radiogroup" aria-labelledby={`${id}-label`} className="inline-flex min-h-11 gap-1 rounded-xl border border-line bg-white p-1">
        {formats.map((f) => (
          <label
            key={f}
            className={`flex cursor-pointer items-center rounded-lg px-4 font-semibold whitespace-nowrap transition-colors has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-yellow ${
              f === value ? 'bg-green text-white' : 'text-ink hover:bg-green-soft'
            }`}
          >
            <input
              type="radio"
              name={`${id}-format`}
              value={f}
              checked={f === value}
              onChange={() => onChange(f)}
              className="sr-only"
            />
            {t.stats.formatLabel(f)}
          </label>
        ))}
      </div>
    </div>
  )
}

/** Bouton ⓘ avec infobulle : survol, clic (épinglée) ou clavier (Entrée/Espace, Échap pour fermer). */
export function InfoTip({ label, text }: { label: string; text: string }) {
  const [open, setOpen] = useState(false)
  const [pinned, setPinned] = useState(false)
  const id = useId()
  const ref = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    if (!open) return
    const close = () => {
      setOpen(false)
      setPinned(false)
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close()
    const onDown = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && close()
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onDown)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onDown)
    }
  }, [open])

  return (
    <span
      ref={ref}
      className="relative inline-flex"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => !pinned && setOpen(false)}
    >
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-describedby={open ? id : undefined}
        onClick={() => {
          setPinned(!pinned)
          setOpen(!pinned)
        }}
        onBlur={() => {
          setOpen(false)
          setPinned(false)
        }}
        className="-my-1 flex h-7 w-7 items-center justify-center rounded-full text-ink-2 hover:bg-green-soft hover:text-green focus-visible:outline-3 focus-visible:outline-yellow"
      >
        <Icon name="info" size={18} />
      </button>
      {open && (
        <span
          role="tooltip"
          id={id}
          className="absolute top-full right-0 z-30 mt-2 w-72 rounded-xl border border-line bg-white p-3 text-[0.92rem] leading-snug font-normal text-ink shadow-lg md:right-auto md:left-1/2 md:-translate-x-1/2"
        >
          {text}
        </span>
      )}
    </span>
  )
}

/* ------------------------------------------------------------------ */
/* Indicateurs de score (Statistiques et Accueil)                      */
/* ------------------------------------------------------------------ */

/** Tuile « Moyenne » : « — / Après 2 parties » avec une seule partie ; règle d'admissibilité dans le ⓘ. */
export function AverageTile({ k }: { k: FormatKpis }) {
  const hint =
    k.rounds === 0
      ? t.stats.kpiNoRounds(k.format)
      : k.average === null
        ? t.stats.kpiAvgAfter2
        : t.stats.kpiAvgHint(k.rounds, k.format)
  return (
    <Stat
      label={
        <span className="flex items-center gap-1">
          {t.stats.kpiAvg}
          <InfoTip label={t.stats.eligibilityLabel} text={t.stats.eligibilityText} />
        </span>
      }
      value={formatDecimal(k.average)}
      hint={hint}
    />
  )
}

/** Tuile « Meilleure partie » : score, parcours et date. */
export function BestTile({ k }: { k: FormatKpis }) {
  return (
    <Stat
      label={t.stats.kpiBest}
      value={k.best?.score ?? t.stats.none}
      hint={k.best ? t.stats.kpiBestHint(k.best.courseName, formatDate(k.best.date)) : undefined}
    />
  )
}

/** Rangée des 4 indicateurs (Statistiques et statistiques d'un parcours). */
export function ScoreKpiRow({ roundsPlayed, holesPlayed, k }: { roundsPlayed: number; holesPlayed: number; k: FormatKpis }) {
  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      <Stat label={t.stats.kpiRounds} value={roundsPlayed} hint={t.stats.kpiHoles(holesPlayed)} />
      <AverageTile k={k} />
      <BestTile k={k} />
      <Stat
        label={t.stats.kpiVsPar}
        value={formatVsParDecimal(k.avgVsPar)}
        hint={k.avgVsPar !== null ? t.stats.kpiVsParHint : undefined}
      />
    </div>
  )
}

/** À la place du graphique tant qu'il y a moins de MIN_ROUNDS_FOR_CHART parties. */
export function ChartPending({ count }: { count: number }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl bg-page/60 px-6 py-10 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-green-soft text-green">
        <Icon name="stats" size={26} />
      </span>
      <p className="text-lg font-semibold">{t.stats.chartEmpty}</p>
      <div className="flex items-center gap-2" aria-label={t.stats.chartProgress(count)} role="img">
        {Array.from({ length: MIN_ROUNDS_FOR_CHART }, (_, i) => (
          <span key={i} className={`h-3 w-3 rounded-full ${i < count ? 'bg-green' : 'border-2 border-line bg-white'}`} />
        ))}
        <span className="ml-1 font-semibold text-ink-2" aria-hidden="true">
          {t.stats.chartProgress(count)}
        </span>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Cartes                                                              */
/* ------------------------------------------------------------------ */

export function SectionCard({
  title,
  subtitle,
  children,
  className = '',
}: {
  title: string
  subtitle?: string
  children: ReactNode
  className?: string
}) {
  return (
    <section className={`card p-5 md:p-6 ${className}`}>
      <h2 className="text-xl font-bold">{title}</h2>
      {subtitle && <p className="text-ink-2">{subtitle}</p>}
      <div className="mt-4">{children}</div>
    </section>
  )
}

/** Petite carte : titre + une ou plusieurs paires libellé/valeur. */
export function MiniCard({
  title,
  icon,
  rows,
  footer,
  accent,
}: {
  title: string
  icon?: Parameters<typeof Icon>[0]['name']
  /** Accent positif (bleu oiselet) : bordure et pastille d'icône. */
  accent?: 'birdie'
  rows: { label: string; value: ReactNode; valueClass?: string }[]
  footer?: ReactNode
}) {
  return (
    <section className={`card flex flex-col p-5 ${accent === 'birdie' ? 'border-birdie/45 bg-birdie-bg/35' : ''}`}>
      <h3 className="mb-3 flex items-center gap-2 text-lg font-bold">
        {icon &&
          (accent === 'birdie' ? (
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-birdie-bg text-birdie">
              <Icon name={icon} size={18} />
            </span>
          ) : (
            <Icon name={icon} size={20} className="text-green" />
          ))}
        {title}
      </h3>
      <dl className="flex flex-col gap-2">
        {rows.map((r) => (
          <div key={r.label} className="flex items-baseline justify-between gap-3">
            <dt className="text-ink-2">{r.label}</dt>
            <dd className={`font-display text-2xl font-bold ${r.valueClass ?? ''}`}>{r.value}</dd>
          </div>
        ))}
      </dl>
      {footer && <p className="mt-auto pt-3 text-[0.92rem] text-ink-2">{footer}</p>}
    </section>
  )
}

/** Couleur d'un écart au par (décimal) : sur-par orange, sous-par bleu. */
export function vsParTone(d: number | null): string {
  if (d === null) return 'text-ink-2'
  const r = Math.round(d * 10) / 10
  if (r > 0) return 'text-over'
  if (r < 0) return 'text-birdie'
  return 'text-green'
}

/* ------------------------------------------------------------------ */
/* Résultats par trou                                                  */
/* ------------------------------------------------------------------ */

const SEGMENTS = [
  { key: 'birdieOrBetter', color: '#2F6FD1', ink: '#FFFFFF', label: t.results.birdieOrBetter },
  { key: 'par', color: '#1E5B3A', ink: '#FFFFFF', label: t.results.par },
  { key: 'bogey', color: '#E0A82E', ink: '#17251C', label: t.results.bogey },
  { key: 'double', color: '#8A3F07', ink: '#FFFFFF', label: t.results.double },
] as const

/** Barre empilée horizontale + légende avec pourcentages. Aigles regroupés avec les oiselets (même couleur). */
export function ResultsBar({ dist }: { dist: Distribution }) {
  const values = {
    birdieOrBetter: { n: dist.counts.eagle + dist.counts.birdie, pct: dist.pct.eagle + dist.pct.birdie },
    par: { n: dist.counts.par, pct: dist.pct.par },
    bogey: { n: dist.counts.bogey, pct: dist.pct.bogey },
    double: { n: dist.counts.double, pct: dist.pct.double },
  }
  return (
    <div>
      <div className="flex h-12 w-full gap-[2px] overflow-hidden rounded-lg bg-white" role="img" aria-label={SEGMENTS.map((s) => `${s.label} ${formatPct(values[s.key].pct)}`).join(', ')}>
        {SEGMENTS.filter((s) => values[s.key].n > 0).map((s) => (
          <div
            key={s.key}
            className="flex items-center justify-center text-[0.95rem] font-bold first:rounded-l-[4px] last:rounded-r-[4px]"
            style={{ width: `${values[s.key].pct}%`, background: s.color, color: s.ink }}
            title={`${s.label} : ${formatPct(values[s.key].pct)} (${values[s.key].n})`}
          >
            {values[s.key].pct >= 9 ? formatPct(values[s.key].pct) : ''}
          </div>
        ))}
      </div>
      <ul className="mt-4 flex flex-col gap-x-8 gap-y-2 sm:flex-row sm:flex-wrap">
        {SEGMENTS.map((s) => (
          <li key={s.key} className="flex items-center gap-2.5">
            <span className="inline-block h-4 w-4 shrink-0 rounded" style={{ background: s.color }} aria-hidden="true" />
            <span className="whitespace-nowrap text-ink">{s.label}</span>
            <span className="font-display ml-auto font-bold whitespace-nowrap sm:ml-1">{formatPct(values[s.key].pct)}</span>
            <span className="text-[0.9rem] text-ink-2">({values[s.key].n})</span>
          </li>
        ))}
      </ul>
      {dist.counts.eagle > 0 && <p className="mt-2 text-[0.9rem] text-ink-2">{t.stats.resultsEagles(dist.counts.eagle)}</p>}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Tableau par parcours                                                */
/* ------------------------------------------------------------------ */

export function CourseStatsTable({
  rows,
  happyId,
  nemesisId,
}: {
  rows: CourseStatsRow[]
  happyId?: string
  nemesisId?: string
}) {
  const navigate = useNavigate()
  const th = 'px-4 py-3 text-left text-[0.9rem] font-bold text-ink-2'
  return (
    <div className="relative -mx-5 overflow-x-auto md:-mx-6">
      <table className="w-full min-w-[720px] border-collapse">
        <thead className="border-y border-line bg-page/60">
          <tr>
            <th scope="col" className={th}>{t.stats.colCourse}</th>
            <th scope="col" className={`${th} text-right`}>{t.stats.colRounds}</th>
            <th scope="col" className={`${th} text-right`}>{t.stats.colAvg}</th>
            <th scope="col" className={`${th} text-right`}>{t.stats.colBest}</th>
            <th scope="col" className={`${th} text-right`}>{t.stats.colVsParHole}</th>
            <th scope="col" className={th}>{t.stats.colLast}</th>
            <th scope="col" className="w-10"><span className="sr-only">{t.stats.courseStatsLink}</span></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr
              key={r.courseId}
              className="cursor-pointer border-b border-line last:border-b-0 hover:bg-green-soft/60"
              onClick={() => navigate(`/parcours/${r.courseId}/stats`)}
            >
              <td className="px-4 py-3">
                <Link
                  to={`/parcours/${r.courseId}/stats`}
                  className="font-semibold text-ink hover:underline"
                  onClick={(e) => e.stopPropagation()}
                >
                  {r.name}
                </Link>
                <div className="mt-1 flex flex-wrap gap-1.5 empty:hidden">
                  {r.courseId === happyId && <Badge tone="blue">{t.stats.badgeHappy}</Badge>}
                  {r.courseId === nemesisId && <Badge tone="orange">{t.stats.badgeNemesis}</Badge>}
                </div>
              </td>
              <td className="px-4 py-3 text-right">{r.rounds}</td>
              <td className="font-display px-4 py-3 text-right text-lg font-bold">
                {formatDecimal(r.avg)}
                {r.avgHoles === 9 && r.avg !== null && (
                  <span className="ml-1.5 rounded-md bg-page px-1.5 py-0.5 align-middle font-sans text-[0.78rem] font-semibold text-ink-2">
                    {t.stats.formatLabel('9')}
                  </span>
                )}
              </td>
              <td className="font-display px-4 py-3 text-right text-lg font-bold">{r.best ?? t.stats.none}</td>
              <td className={`font-display px-4 py-3 text-right text-lg font-bold ${vsParTone(r.avgVsParPerHole)}`}>
                {formatVsParDecimal(r.avgVsParPerHole, 2)}
              </td>
              <td className="px-4 py-3 whitespace-nowrap text-ink-2">{formatDate(r.lastPlayed)}</td>
              <td className="pr-3 text-ink-2"><Icon name="chevronRight" size={20} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Bande trou par trou                                                 */
/* ------------------------------------------------------------------ */

/** Classe de couleur selon l'écart moyen au par d'un trou. */
export function avgHoleClass(d: number | null): string {
  if (d === null) return ''
  if (d <= -0.5) return 'cell-birdie'
  if (d < 0.5) return 'cell-par'
  if (d < 1.5) return 'cell-bogey'
  return 'cell-double'
}

export function HoleStrip({ holes }: { holes: CourseHoleRow[] }) {
  const cols = holes.length === 18 ? 'grid-cols-6 sm:grid-cols-9 xl:grid-cols-18' : 'grid-cols-5 sm:grid-cols-9'
  return (
    <ol className={`grid gap-2 ${cols}`}>
      {holes.map((h) => (
        <li
          key={h.hole}
          className={`flex flex-col items-center rounded-xl border-2 px-1 py-2 text-center ${
            h.attempts ? avgHoleClass(h.avgVsPar) : 'border-dashed border-line bg-page text-ink-2'
          }`}
          title={h.attempts ? t.stats.holeAttempts(h.attempts) : t.stats.holeNotPlayed}
          aria-label={
            h.attempts
              ? t.stats.holeDetail(h.hole, h.par, formatDecimal(h.avgScore), formatVsParDecimal(h.avgVsPar))
              : `${t.stats.holeLabel(h.hole)} — ${t.stats.holeNotPlayed}`
          }
        >
          <span className="text-[0.78rem] font-bold tracking-wide uppercase opacity-80">{h.hole}</span>
          <span className="text-[0.78rem] opacity-80">
            {t.common.par} {h.par}
          </span>
          <span className="font-display mt-1 text-xl leading-none font-bold">{formatDecimal(h.avgScore)}</span>
          <span className="mt-1 text-[0.78rem] font-semibold">{h.attempts ? formatVsParDecimal(h.avgVsPar) : ''}</span>
        </li>
      ))}
    </ol>
  )
}
