import { Link } from 'react-router'
import { repo } from '../data/repository'
import { useRepoQuery } from '../hooks/useRepo'
import { Button, ButtonLink, Stat } from '../components/ui'
import { Icon } from '../components/Icon'
import { RoundsTable } from '../components/RoundsTable'
import { useConfirm } from '../components/feedback'
import { defaultFormat, formatKpis, kpis, seasons } from '../lib/stats'
import { AverageTile, BestTile } from '../components/stats'
import { daysBetween, formatDate, formatLongDate, greeting, seasonOf } from '../lib/format'
import { holesEntered } from '../lib/scoring'
import { BADGE_COUNT, evaluateBadges } from '../lib/badges'
import { wrappedCardSeason } from '../lib/wrapped'
import { BadgeIcon } from '../components/BadgeIcon'
import { t } from '../i18n/fr'

const BACKUP_REMINDER_DAYS = 30

export function Home() {
  const confirm = useConfirm()
  const data = useRepoQuery(async (r) => ({
    rounds: await r.listRounds(),
    courses: await r.listCourses({ includeArchived: true }),
    draft: await r.getDraft(),
    lastBackupAt: await r.getMeta<string>('lastBackupAt'),
    dismissedSeason: await r.getMeta<number>('wrappedDismissedSeason'),
    coursesReviewed: !!(await r.getMeta<boolean>('coursesReviewed')),
  }))

  if (!data) return <p className="text-ink-2">{t.common.loading}</p>

  const { rounds, courses, draft, lastBackupAt, dismissedSeason, coursesReviewed } = data
  const wrappedYear = wrappedCardSeason(rounds, new Date(), dismissedSeason)
  const badgesUnlocked = evaluateBadges(rounds, courses).filter((b) => b.unlocked).length
  // Saison affichée : l'année en cours, ou la plus récente qui contient des parties.
  const currentYear = new Date().getFullYear()
  const year = rounds.some((r) => r.date.startsWith(String(currentYear)))
    ? currentYear
    : (seasons(rounds)[0] ?? currentYear)
  // Mêmes règles que Statistiques : le format (18 ou 9 trous) qui a le plus de parties cette saison.
  const seasonRounds = rounds.filter((r) => seasonOf(r.date) === year)
  const k = kpis(seasonRounds)
  const fk = formatKpis(seasonRounds, defaultFormat(seasonRounds))

  const daysSinceBackup = lastBackupAt ? daysBetween(lastBackupAt) : null
  const showBackupReminder =
    rounds.length > 0 && (daysSinceBackup === null || daysSinceBackup > BACKUP_REMINDER_DAYS)

  const draftCourse = draft ? courses.find((c) => c.id === draft.courseId) : undefined
  const draftLink = draft?.editingRoundId ? `/parties/${draft.editingRoundId}/modifier` : '/nouvelle-partie'

  const discardDraft = async () => {
    const ok = await confirm({ title: t.home.discardDraftConfirm, confirmLabel: t.home.discardDraft, danger: true })
    if (ok) await repo.clearDraft()
  }

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-center justify-between gap-5">
        <div>
          <p className="font-semibold text-ink-2">{formatLongDate()}</p>
          <h1 className="text-[2.3rem] leading-tight font-bold md:text-[2.7rem]">{greeting()} !</h1>
        </div>
        <Link
          to="/nouvelle-partie"
          className="inline-flex min-h-16 items-center gap-3 rounded-2xl border border-yellow-dark/40 bg-yellow px-7 py-3 text-ink transition-[background-color,transform] duration-200 hover:bg-yellow-dark active:translate-y-px"
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-ink/10">
            <Icon name="plus" size={26} />
          </span>
          <span className="text-left">
            <span className="font-display block text-[1.4rem] leading-tight font-bold">{t.home.newRound}</span>
            <span className="text-[0.9rem] font-medium">{t.home.newRoundHint}</span>
          </span>
        </Link>
      </header>

      {showBackupReminder && (
        <div className="card flex flex-wrap items-center gap-4 border-bogey/50 bg-bogey-bg/60 p-5" role="note">
          <Icon name="shield" size={28} className="shrink-0 text-[#7a5408]" />
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-bold">{t.home.backupReminderTitle}</h2>
            <p className="text-ink-2">{t.home.backupReminderText(daysSinceBackup)}</p>
          </div>
          <ButtonLink to="/reglages" variant="secondary" icon="download">
            {t.home.backupReminderButton}
          </ButtonLink>
        </div>
      )}

      {draft && (
        <div className="card flex flex-wrap items-center gap-4 border-green/40 bg-green-soft p-5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-green text-white">
            <Icon name="edit" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-bold">{t.home.resumeTitle}</h2>
            <p className="text-ink-2">
              {t.home.resumeText(draftCourse?.name ?? '—', formatDate(draft.date))}
              {draft.entryMode === 'holes' &&
                ` · ${t.entry.summaryEnteredValue(holesEntered(draft.scores), draft.scores.length)}`}
            </p>
          </div>
          <Button variant="ghost" onClick={discardDraft}>
            {t.home.discardDraft}
          </Button>
          <ButtonLink to={draftLink} variant="primary" icon="play">
            {t.home.resumeButton}
          </ButtonLink>
        </div>
      )}

      {wrappedYear !== null && (
        <section className="relative flex flex-wrap items-center gap-5 overflow-hidden rounded-[var(--radius-card)] bg-green-dark p-6 text-white md:p-7">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-yellow text-green-dark">
            <Icon name="trophy" size={30} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-[1.7rem] leading-tight font-bold">{t.bilan.homeCardTitle(wrappedYear)}</h2>
            <p className="text-on-green">{t.bilan.homeCardText}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to={`/bilan?saison=${wrappedYear}&story=1`}
              className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-yellow px-5 text-lg font-bold text-green-dark hover:bg-yellow-dark"
            >
              <Icon name="play" size={20} />
              {t.bilan.homeCardButton}
            </Link>
            <button
              type="button"
              onClick={() => repo.setMeta('wrappedDismissedSeason', wrappedYear)}
              className="min-h-11 rounded-xl px-4 font-semibold text-on-green hover:bg-white/10 hover:text-white"
            >
              {t.bilan.homeCardDismiss}
            </button>
          </div>
        </section>
      )}

      {courses.length === 0 || rounds.length === 0 ? (
        <FirstRunChecklist reviewed={coursesReviewed} courses={courses.filter((c) => !c.archived).length} rounds={rounds.length} />
      ) : (
        <>
          <section>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-2xl font-bold">{t.home.seasonTitle(year)}</h2>
              <Link
                to="/statistiques"
                className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-green hover:underline"
              >
                <Icon name="stats" size={20} />
                {t.home.seeStats}
                <Icon name="chevronRight" size={20} />
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <Stat label={t.home.kpiRounds} value={k.roundsPlayed} hint={t.stats.kpiHoles(k.holesPlayed)} />
              <AverageTile k={fk} />
              <BestTile k={fk} />
              <Link
                to="/bilan?onglet=badges"
                className="card group flex flex-col p-5 transition-colors hover:border-green hover:bg-green-soft"
              >
                <span className="flex items-center justify-between gap-2 text-[0.95rem] font-semibold text-ink-2">
                  {t.badges.title}
                  <Icon name="chevronRight" size={20} className="text-green transition-transform group-hover:translate-x-0.5" />
                </span>
                <span className="mt-1 flex items-center gap-3">
                  <span className="font-display text-[2.4rem] leading-none font-bold text-ink">
                    {badgesUnlocked}
                    <span className="text-[1.4rem] text-ink-2"> / {BADGE_COUNT}</span>
                  </span>
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-yellow text-green-dark">
                    <BadgeIcon icon="trophy" size={20} />
                  </span>
                </span>
              </Link>
            </div>
          </section>

          {rounds.length > 0 && (
            <section>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-2xl font-bold">{t.home.recentTitle}</h2>
                <Link to="/parties" className="inline-flex min-h-11 items-center gap-1 font-semibold text-green hover:underline">
                  {t.home.seeAll}
                  <Icon name="chevronRight" size={20} />
                </Link>
              </div>
              <RoundsTable rounds={rounds.slice(0, 5)} />
            </section>
          )}
        </>
      )}
    </div>
  )
}

/** Premier lancement : 3 étapes qui se cochent toutes seules selon les données. */
function FirstRunChecklist({ reviewed, courses, rounds }: { reviewed: boolean; courses: number; rounds: number }) {
  // Étape 1 : cochée dès qu'elle a ouvert Parcours (ou modifié un parcours) — drapeau `coursesReviewed`.
  const done = [reviewed, rounds > 0, rounds > 0]
  const links = ['/parcours', '/nouvelle-partie', '/statistiques']
  const next = done.indexOf(false)
  const doneCount = done.filter(Boolean).length
  return (
    <section className="card p-6 md:p-8" aria-labelledby="first-run-title">
      <div className="mb-6 flex items-start gap-4">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-yellow text-green-dark">
          <Icon name="flag" size={28} />
        </span>
        <div>
          <h2 id="first-run-title" className="text-[1.7rem] leading-tight font-bold">
            {t.home.firstRunTitle}
          </h2>
          <p className="text-ink-2">
            {t.home.firstRunText} · {t.home.firstRunProgress(doneCount)}
          </p>
        </div>
      </div>
      <ol className="flex flex-col gap-3">
        {t.home.firstRunSteps.map((step, i) => {
          const isDone = done[i]
          const isNext = i === next
          return (
            <li
              key={step.title}
              className={`flex flex-wrap items-center gap-4 rounded-2xl border p-4 ${
                isNext ? 'border-green bg-green-soft' : 'border-line'
              }`}
            >
              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-display text-lg font-bold ${
                  isDone ? 'bg-green text-white' : isNext ? 'bg-yellow text-green-dark' : 'bg-page text-ink-2'
                }`}
              >
                {isDone ? <Icon name="check" size={22} /> : i + 1}
                <span className="sr-only">{isDone ? t.home.stepDone : t.home.stepTodo}</span>
              </span>
              <div className="min-w-0 flex-1">
                <p className={`text-lg font-bold ${isDone ? 'text-ink-2 line-through decoration-2' : ''}`}>
                  {i + 1}. {step.title}
                </p>
                <p className="text-ink-2">{step.text}</p>
              </div>
              {/* Bouton sur l'étape suivante ; « Nouvelle partie » reste accessible dès qu'un parcours existe. */}
              {(isNext || (i === 1 && !isDone && courses > 0)) && (
                <ButtonLink
                  to={links[i]}
                  variant={i === 0 ? 'primary' : 'cta'}
                  icon={i === 0 ? 'flag' : i === 2 ? 'stats' : 'plus'}
                >
                  {step.button}
                </ButtonLink>
              )}
            </li>
          )
        })}
      </ol>
    </section>
  )
}
