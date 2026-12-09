import { useNavigate, useParams } from 'react-router'
import { repo } from '../data/repository'
import { useRepoQuery } from '../hooks/useRepo'
import { Button, ButtonLink, Card, PageHeader } from '../components/ui'
import { Icon } from '../components/Icon'
import { ScorecardView } from '../components/ScorecardView'
import { RoundBadges } from '../components/RoundBadges'
import { vsParClass } from '../components/scorecardLayout'
import { useConfirm, useToast } from '../components/feedback'
import { formatVsPar, roundPar, roundTotal, vsPar } from '../lib/scoring'
import { formatDate } from '../lib/format'
import { t } from '../i18n/fr'
import type { HoleResult } from '../lib/scoring'

const LEGEND: HoleResult[] = ['birdie', 'par', 'bogey', 'double']

export function RoundDetail() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const confirm = useConfirm()
  const toast = useToast()
  const round = useRepoQuery(async (r) => (await r.getRound(id)) ?? null, [id])

  if (round === undefined) return <p className="text-ink-2">{t.common.loading}</p>
  if (round === null) return <p className="text-ink-2">{t.common.notFound}</p>

  const total = roundTotal(round)
  const d = vsPar(round)
  const totalPutts =
    round.entryMode === 'total'
      ? round.totalPutts
      : round.putts?.some((p) => p !== null)
        ? round.putts.reduce<number>((a, p) => a + (p ?? 0), 0)
        : undefined

  const onDelete = async () => {
    const ok = await confirm({
      title: t.rounds.deleteConfirmTitle,
      text: t.rounds.deleteConfirmText,
      confirmLabel: t.common.delete,
      danger: true,
    })
    if (!ok) return
    await repo.deleteRound(round.id)
    toast(t.rounds.deleted)
    navigate('/parties', { replace: true })
  }

  const hasDetails = !!(round.partners?.length || round.weather || round.mood || round.notes)

  return (
    <>
      <PageHeader
        title={round.courseNameSnapshot}
        subtitle={`${formatDate(round.date)} · ${t.common.holes(round.parsSnapshot.length)}`}
        back="/parties"
        actions={
          <>
            <ButtonLink to={`/parties/${round.id}/modifier`} variant="primary" icon="edit">
              {t.common.edit}
            </ButtonLink>
            <Button variant="danger" icon="trash" onClick={onDelete}>
              {t.common.delete}
            </Button>
          </>
        }
      />

      <div className="flex flex-col gap-5">
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="card p-5">
            <div className="font-semibold text-ink-2">{t.common.score}</div>
            <div className="font-display text-[3rem] leading-none font-bold">{total ?? '–'}</div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <RoundBadges round={round} />
            </div>
          </div>
          <div className="card p-5">
            <div className="font-semibold text-ink-2">{t.entry.summaryVsPar}</div>
            <div className={`font-display text-[3rem] leading-none font-bold ${vsParClass(d)}`}>{formatVsPar(d)}</div>
            <div className="mt-2 text-ink-2">
              {t.common.par} {roundPar(round)}
            </div>
          </div>
          <div className="card p-5">
            <div className="font-semibold text-ink-2">{t.rounds.putts}</div>
            <div className="font-display text-[3rem] leading-none font-bold">{totalPutts ?? '–'}</div>
          </div>
        </div>

        <Card tight>
          {round.entryMode === 'holes' ? (
            <>
              <ScorecardView round={round} />
              <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-[0.9rem] text-ink-2">
                <span className="font-semibold">{t.results.legend} :</span>
                {LEGEND.map((r) => (
                  <span key={r} className="inline-flex items-center gap-2">
                    <span className={`inline-block h-5 w-5 rounded border-2 cell-${r}`} aria-hidden="true" />
                    {r === 'birdie' ? t.results.birdieOrBetter : t.results[r]}
                  </span>
                ))}
              </div>
            </>
          ) : (
            <p className="flex items-center gap-2 text-ink-2">
              <Icon name="info" />
              {t.rounds.totalOnlyText}
            </p>
          )}
        </Card>

        <Card>
          <h2 className="mb-4 text-xl font-bold">{t.entry.details}</h2>
          {!hasDetails ? (
            <p className="text-ink-2">{t.rounds.noDetails}</p>
          ) : (
            <dl className="grid gap-4 sm:grid-cols-2">
              {round.partners?.length ? (
                <div>
                  <dt className="font-semibold text-ink-2">{t.rounds.partners}</dt>
                  <dd className="mt-1 flex flex-wrap gap-2">
                    {round.partners.map((p) => (
                      <span key={p} className="rounded-full bg-green-soft px-3 py-1 font-semibold text-green">
                        {p}
                      </span>
                    ))}
                  </dd>
                </div>
              ) : null}
              {round.weather && (
                <div>
                  <dt className="font-semibold text-ink-2">{t.rounds.weather}</dt>
                  <dd className="mt-1 inline-flex items-center gap-2 font-semibold">
                    <Icon name={round.weather} /> {t.weather[round.weather]}
                  </dd>
                </div>
              )}
              {round.mood && (
                <div>
                  <dt className="font-semibold text-ink-2">{t.rounds.mood}</dt>
                  <dd className="mt-1 font-semibold">
                    {round.mood}/5 — {t.entry.moodLabels[round.mood - 1]}
                  </dd>
                </div>
              )}
              {round.notes && (
                <div className="sm:col-span-2">
                  <dt className="font-semibold text-ink-2">{t.rounds.notes}</dt>
                  <dd className="mt-1 whitespace-pre-line">{round.notes}</dd>
                </div>
              )}
            </dl>
          )}
        </Card>
      </div>
    </>
  )
}
