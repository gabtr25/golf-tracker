import { useMemo, type ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import { useRepoQuery } from '../hooks/useRepo'
import { ButtonLink, EmptyState, PageHeader } from '../components/ui'
import { BadgeMedal } from '../components/BadgeIcon'
import { WrappedStory } from '../components/WrappedStory'
import { Icon } from '../components/Icon'
import { buildWrapped, wrappedSeasons, type WrappedData } from '../lib/wrapped'
import { BADGE_COUNT, evaluateBadges, type Badge, type BadgeCategory } from '../lib/badges'
import {
  formatDate,
  formatDecimal,
  formatInt,
  formatVsParDecimal,
  monthName,
  weekdayName,
} from '../lib/format'
import { t } from '../i18n/fr'

type Tab = 'bilan' | 'badges'

/** Bilan de saison : onglets « Mon bilan » et « Badges », lecteur en mode story. */
export function Wrapped() {
  const [params, setParams] = useSearchParams()
  const data = useRepoQuery(async (r) => ({
    rounds: await r.listRounds(),
    courses: await r.listCourses({ includeArchived: true }),
  }))

  const tab: Tab = params.get('onglet') === 'badges' ? 'badges' : 'bilan'
  const years = useMemo(() => (data ? wrappedSeasons(data.rounds) : []), [data])
  const year = Number(params.get('saison')) || years[0]
  const storyOpen = params.get('story') === '1'

  const wrapped = useMemo(
    () => (data && year && years.includes(year) ? buildWrapped(data.rounds, data.courses, year) : null),
    [data, year, years],
  )
  const badges = useMemo(() => (data ? evaluateBadges(data.rounds, data.courses) : []), [data])

  const set = (patch: Record<string, string | null>, replace = true) => {
    const next = new URLSearchParams(params)
    for (const [k, v] of Object.entries(patch)) {
      if (v === null) next.delete(k)
      else next.set(k, v)
    }
    setParams(next, { replace })
  }

  if (!data) return <p className="text-ink-2">{t.common.loading}</p>

  const tabs: { id: Tab; label: string }[] = [
    { id: 'bilan', label: t.bilan.tabSummary },
    { id: 'badges', label: t.bilan.tabBadges },
  ]

  return (
    <>
      <PageHeader title={t.bilan.title} />
      <div role="tablist" aria-label={t.bilan.title} className="mb-6 inline-flex gap-1 rounded-2xl border border-line bg-white p-1">
        {tabs.map((x) => (
          <button
            key={x.id}
            type="button"
            role="tab"
            id={`tab-${x.id}`}
            aria-selected={tab === x.id}
            aria-controls={`panel-${x.id}`}
            onClick={() => set({ onglet: x.id === 'badges' ? 'badges' : null })}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                const other = x.id === 'bilan' ? 'badges' : 'bilan'
                set({ onglet: other === 'badges' ? 'badges' : null })
                requestAnimationFrame(() => document.getElementById(`tab-${other}`)?.focus())
              }
            }}
            tabIndex={tab === x.id ? 0 : -1}
            className={`min-h-11 rounded-xl px-5 font-semibold transition-colors ${
              tab === x.id ? 'bg-green text-white' : 'text-ink-2 hover:bg-green-soft'
            }`}
          >
            {x.label}
          </button>
        ))}
      </div>

      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
        {tab === 'badges' ? (
          <BadgesPanel badges={badges} />
        ) : !wrapped ? (
          <EmptyState
            icon="trophy"
            title={t.bilan.emptyTitle}
            text={t.bilan.empty}
            action={
              <ButtonLink to="/nouvelle-partie" variant="cta" icon="plus">
                {t.home.newRound}
              </ButtonLink>
            }
          />
        ) : (
          <SummaryPanel
            w={wrapped}
            years={years}
            onYear={(y) => set({ saison: String(y) })}
            onLaunch={() => set({ story: '1' }, false)}
          />
        )}
      </div>

      {storyOpen && wrapped && <WrappedStory key={wrapped.year} data={wrapped} onClose={() => set({ story: null })} />}
    </>
  )
}

/* ------------------------------------------------------------------ */
/* Mon bilan                                                           */
/* ------------------------------------------------------------------ */

function SummaryPanel({
  w,
  years,
  onYear,
  onLaunch,
}: {
  w: WrappedData
  years: number[]
  onYear: (y: number) => void
  onLaunch: () => void
}) {
  const s = t.story
  return (
    <>
      <div className="mb-6">
        <label htmlFor="bilan-season" className="field-label">
          {t.bilan.season}
        </label>
        <select
          id="bilan-season"
          className="input w-auto min-w-40"
          value={w.year}
          onChange={(e) => onYear(Number(e.target.value))}
        >
          {years.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
      </div>

      <section className="mb-8 flex flex-col items-start gap-5 rounded-[var(--radius-card)] bg-green-dark p-6 text-white md:flex-row md:items-center md:justify-between md:p-8">
        <div>
          <p className="font-semibold tracking-wide text-yellow uppercase">{t.story.introKicker}</p>
          <h2 className="font-display mt-1 text-[2.4rem] leading-tight font-bold md:text-[3rem]">
            {s.introTitle(w.year)}
          </h2>
          <p className="mt-1 text-on-green">{w.short ? t.bilan.shortNote : t.bilan.launchHint}</p>
        </div>
        <button
          type="button"
          onClick={onLaunch}
          className="inline-flex min-h-16 shrink-0 items-center gap-3 rounded-2xl bg-yellow px-8 text-xl font-bold text-green-dark hover:bg-yellow-dark"
        >
          <Icon name="play" size={24} />
          {t.bilan.launch}
        </button>
      </section>

      <div className="grid gap-5 md:grid-cols-2">
        <Block title={t.bilan.summaryVolume}>
          <Row label={s.rounds(w.volume.rounds)} value={formatInt(w.volume.rounds)} />
          <Row label={s.holes(w.volume.holes)} value={formatInt(w.volume.holes)} />
          <Row label={s.strokes} value={formatInt(w.volume.strokes)} />
          {w.volume.km > 0 && <Row label={s.kmLabel} value={formatInt(w.volume.km)} />}
        </Block>

        {w.score && (
          <Block title={t.bilan.summaryScore}>
            {w.score.avg18 !== null && <Row label={s.avg18} value={formatDecimal(w.score.avg18)} />}
            {w.score.avg9 !== null && <Row label={s.avg9} value={formatDecimal(w.score.avg9)} />}
            {w.score.best18 !== null && <Row label={s.best18} value={formatInt(w.score.best18)} />}
            {w.score.delta !== null && w.score.prevYear !== null && (
              <Row label={`vs ${w.score.prevYear}`} value={formatVsParDecimal(w.score.delta)} />
            )}
          </Block>
        )}

        {w.holes && (
          <Block title={t.bilan.summaryHoles}>
            <Row label={s.birdies(w.holes.birdiesOrBetter)} value={formatInt(w.holes.birdiesOrBetter)} />
            <Row label={s.pars(w.holes.pars)} value={formatInt(w.holes.pars)} />
            <Row label={s.streak} value={formatInt(w.holes.bestParStreak)} />
            {w.holes.mostPars && (
              <p className="pt-3 text-ink-2">
                {s.mostPars(w.holes.mostPars.pars, w.holes.mostPars.courseName, formatDate(w.holes.mostPars.date))}
              </p>
            )}
          </Block>
        )}

        {w.courses && (
          <Block title={t.bilan.summaryCourses}>
            {w.courses.happy && <Row label={s.happy} value={w.courses.happy.name} text />}
            {w.courses.nemesis && <Row label={s.nemesis} value={w.courses.nemesis.name} text />}
            {w.courses.cursed && (
              <Row
                label={s.cursed}
                value={s.holeLine(
                  w.courses.cursed.hole,
                  w.courses.cursed.courseName,
                  formatDecimal(w.courses.cursed.avgScore),
                  w.courses.cursed.par,
                )}
                text
              />
            )}
            {w.courses.favorite && (
              <Row
                label={s.favorite}
                value={s.holeLine(
                  w.courses.favorite.hole,
                  w.courses.favorite.courseName,
                  formatDecimal(w.courses.favorite.avgScore),
                  w.courses.favorite.par,
                )}
                text
              />
            )}
          </Block>
        )}

        {w.rhythm && (
          <Block title={t.bilan.summaryRhythm}>
            {w.rhythm.busiestMonth && (
              <Row label={s.busiestMonthLabel(w.rhythm.busiestMonth.rounds)} value={cap(monthName(w.rhythm.busiestMonth.month))} text />
            )}
            {w.rhythm.longestGapDays !== null && (
              <Row label={s.longestGapLabel} value={`${w.rhythm.longestGapDays} ${s.days}`} text />
            )}
            {w.rhythm.topWeekday !== null && (
              <Row label={s.topWeekdayLabel.replace(/ : le$/, '')} value={cap(weekdayName(w.rhythm.topWeekday))} text />
            )}
          </Block>
        )}

        <Block title={t.bilan.summaryBadges}>
          {w.badges.length ? (
            <ul className="flex flex-col gap-3">
              {w.badges.map((b) => (
                <li key={b.id} className="flex items-center gap-3">
                  <BadgeMedal icon={b.icon} unlocked size="sm" />
                  <span className="font-semibold">{b.name}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-ink-2">{t.bilan.noBadgesThisSeason}</p>
          )}
        </Block>
      </div>
    </>
  )
}

const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1)

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="card p-5 md:p-6">
      <h3 className="mb-3 text-xl font-bold">{title}</h3>
      <div className="divide-y divide-line">{children}</div>
    </section>
  )
}

function Row({ label, value, text = false }: { label: string; value: ReactNode; text?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2.5">
      <span className="text-ink-2 first-letter:uppercase">{label}</span>
      <span className={text ? 'text-right font-semibold' : 'font-display text-2xl font-bold tabular-nums'}>{value}</span>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Badges                                                              */
/* ------------------------------------------------------------------ */

function BadgesPanel({ badges }: { badges: Badge[] }) {
  const unlocked = badges.filter((b) => b.unlocked).length
  const groups: BadgeCategory[] = ['progression', 'fun']
  return (
    <>
      <p className="mb-6 flex items-center gap-3">
        <span className="font-display text-[2.4rem] leading-none font-bold text-green">
          {t.badges.counter(unlocked, BADGE_COUNT)}
        </span>
      </p>
      {groups.map((g) => (
        <section key={g} className="mb-8">
          <h2 className="mb-4 text-2xl font-bold">{t.badges.categories[g]}</h2>
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {badges
              .filter((b) => b.category === g)
              .map((b) => (
                <BadgeCard key={b.id} b={b} />
              ))}
          </ul>
        </section>
      ))}
    </>
  )
}

function BadgeCard({ b }: { b: Badge }) {
  const unit = t.badges.progressUnit[b.id]
  return (
    <li className={`card flex gap-4 p-5 ${b.unlocked ? '' : 'bg-page/60'}`}>
      <BadgeMedal icon={b.icon} unlocked={b.unlocked} />
      <div className="min-w-0 flex-1">
        <h3 className={`font-display text-lg font-bold ${b.unlocked ? 'text-ink' : 'text-ink-2'}`}>{b.name}</h3>
        <p className="text-[0.95rem] text-ink-2">{b.description}</p>
        {b.unlocked && b.unlockedAt ? (
          <p className="mt-2 text-sm font-semibold text-green">{t.badges.unlockedOn(formatDate(b.unlockedAt))}</p>
        ) : b.progress ? (
          <div className="mt-3">
            <div
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={b.progress.target}
              aria-valuenow={b.progress.current}
              aria-label={b.name}
              className="h-2 overflow-hidden rounded-full bg-line"
            >
              <div
                className="h-full rounded-full bg-green"
                style={{ width: `${(b.progress.current / b.progress.target) * 100}%` }}
              />
            </div>
            <p className="mt-1 text-sm text-ink-2">
              {unit ? unit(b.progress.current, b.progress.target) : t.badges.progress(b.progress.current, b.progress.target)}
            </p>
          </div>
        ) : (
          <p className="mt-2 text-sm font-semibold text-ink-2">{t.badges.locked}</p>
        )}
      </div>
    </li>
  )
}
