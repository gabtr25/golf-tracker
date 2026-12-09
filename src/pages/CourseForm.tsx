import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { repo } from '../data/repository'
import type { HoleCount } from '../data/db'
import { useRepoQuery } from '../hooks/useRepo'
import { Button, Card, PageHeader, Segmented } from '../components/ui'
import { Icon } from '../components/Icon'
import { useConfirm, useToast } from '../components/feedback'
import { CourseNote } from './Courses'
import { t } from '../i18n/fr'

const MIN_PAR = 3
const MAX_PAR = 6

function ParStepper({
  hole,
  value,
  onChange,
}: {
  hole: number
  value: number
  onChange: (v: number) => void
}) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-line bg-page px-1 py-1.5">
      <span className="text-[0.78rem] font-semibold tracking-wide text-ink-2 uppercase">{hole}</span>
      <button
        type="button"
        className="flex h-11 w-11 items-center justify-center rounded-lg text-green hover:bg-green-soft disabled:opacity-30"
        onClick={() => onChange(value + 1)}
        disabled={value >= MAX_PAR}
        aria-label={`${t.common.increase} — ${t.courses.hole(hole)}`}
      >
        <Icon name="plus" size={20} />
      </button>
      <span
        className="font-display text-2xl leading-none font-bold"
        aria-live="polite"
        aria-label={`${t.courses.hole(hole)} : ${t.common.par} ${value}`}
      >
        {value}
      </span>
      <button
        type="button"
        className="flex h-11 w-11 items-center justify-center rounded-lg text-green hover:bg-green-soft disabled:opacity-30"
        onClick={() => onChange(value - 1)}
        disabled={value <= MIN_PAR}
        aria-label={`${t.common.decrease} — ${t.courses.hole(hole)}`}
      >
        <Icon name="minus" size={20} />
      </button>
    </div>
  )
}

export function CourseForm() {
  const { id } = useParams()
  const navigate = useNavigate()
  // ?retour=partie : créé depuis « Nouvelle partie » → on y retourne avec ce parcours choisi.
  const [params] = useSearchParams()
  const fromEntry = params.get('retour') === 'partie'
  const confirm = useConfirm()
  const toast = useToast()
  const isNew = !id

  const existing = useRepoQuery(async (r) => (id ? (await r.getCourse(id)) ?? null : null), [id])
  const roundCount = useRepoQuery(async (r) => (id ? (await r.countRoundsByCourse())[id] ?? 0 : 0), [id])

  const [name, setName] = useState('')
  const [holeCount, setHoleCount] = useState<HoleCount>(18)
  const [pars, setPars] = useState<number[]>(Array(18).fill(4))
  const [notes, setNotes] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loaded, setLoaded] = useState(isNew)

  useEffect(() => {
    if (existing && !loaded) {
      setName(existing.name)
      setHoleCount(existing.holeCount)
      setPars(existing.pars)
      setNotes(existing.notes ?? '')
      setLoaded(true)
    }
  }, [existing, loaded])

  if (!isNew && existing === null) return <p className="text-ink-2">{t.common.notFound}</p>
  if (!loaded) return <p className="text-ink-2">{t.common.loading}</p>

  const totalPar = pars.reduce((a, b) => a + b, 0)
  const locked = (roundCount ?? 0) > 0

  const changeHoleCount = (n: HoleCount) => {
    setHoleCount(n)
    setPars((p) => (n === 9 ? p.slice(0, 9) : [...p, ...Array(18 - p.length).fill(4)]))
  }

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) {
      setError(t.courses.nameRequired)
      return
    }
    const saved = await repo.saveCourse({
      id: existing?.id,
      name: name.trim(),
      holeCount,
      pars,
      notes: notes.trim() || undefined,
    })
    toast(t.courses.saved)
    void repo.setMeta('coursesReviewed', true)
    navigate(fromEntry ? `/nouvelle-partie?parcours=${saved.id}` : '/parcours', fromEntry ? { replace: true } : undefined)
  }

  const onArchive = async () => {
    if (!existing) return
    await repo.setCourseArchived(existing.id, !existing.archived)
    void repo.setMeta('coursesReviewed', true)
    navigate('/parcours')
  }

  const onDelete = async () => {
    if (!existing) return
    if (locked) {
      const archive = await confirm({
        title: t.common.delete,
        text: t.courses.cannotDelete,
        confirmLabel: existing.archived ? t.common.close : t.courses.archive,
      })
      if (archive && !existing.archived) await onArchive()
      return
    }
    const ok = await confirm({ title: t.courses.deleteConfirm, confirmLabel: t.common.delete, danger: true })
    if (!ok) return
    await repo.deleteCourse(existing.id)
    navigate('/parcours')
  }

  const rows = holeCount === 18 ? [pars.slice(0, 9), pars.slice(9)] : [pars]

  return (
    <>
      <PageHeader title={isNew ? t.courses.newTitle : t.courses.editTitle} back={fromEntry ? '/nouvelle-partie' : '/parcours'} />

      {existing?.notes && (
        <div className="card mb-5 border-green/30 bg-green-soft px-5 py-3" role="note">
          <CourseNote text={existing.notes} className="text-[0.98rem] text-ink" />
        </div>
      )}

      <form onSubmit={onSubmit} className="flex flex-col gap-5">
        <Card>
          <div className="grid gap-5 md:grid-cols-[1fr_auto] md:items-end">
            <div>
              <label htmlFor="course-name" className="field-label">
                {t.courses.name}
              </label>
              <input
                id="course-name"
                className="input text-lg"
                value={name}
                onChange={(e) => {
                  setName(e.target.value)
                  setError(null)
                }}
                placeholder={t.courses.namePlaceholder}
                autoFocus={isNew}
                aria-invalid={!!error}
                aria-describedby={error ? 'course-name-err' : undefined}
              />
              {error && (
                <p id="course-name-err" className="mt-1.5 font-semibold text-danger">
                  {error}
                </p>
              )}
            </div>
            <div>
              <Segmented
                name="holeCount"
                label={t.courses.holeCount}
                value={String(holeCount) as '9' | '18'}
                onChange={(v) => changeHoleCount(Number(v) as HoleCount)}
                options={[
                  { value: '9', label: t.courses.nine, disabled: locked && holeCount !== 9 },
                  { value: '18', label: t.courses.eighteen, disabled: locked && holeCount !== 18 },
                ]}
              />
            </div>
          </div>
          {locked && <p className="mt-2 text-sm text-ink-2">{t.courses.holeCountLocked}</p>}
        </Card>

        <Card>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold">{t.courses.parsTitle}</h2>
              <p className="text-ink-2">{t.courses.parsHint}</p>
            </div>
            <div className="flex items-center gap-4">
              <div className="text-right">
                <div className="text-sm font-semibold text-ink-2">{t.courses.totalParLive}</div>
                <div className="font-display text-3xl leading-none font-bold text-green" aria-live="polite">
                  {totalPar}
                </div>
              </div>
              <Button variant="secondary" onClick={() => setPars(Array(holeCount).fill(4))}>
                {t.courses.allPar4}
              </Button>
            </div>
          </div>
          <div className="flex flex-col gap-3">
            {rows.map((row, ri) => (
              <div key={ri} className="grid max-w-[680px] grid-cols-5 gap-2 sm:grid-cols-9">
                {row.map((p, i) => {
                  const idx = ri * 9 + i
                  return (
                    <ParStepper
                      key={idx}
                      hole={idx + 1}
                      value={p}
                      onChange={(v) =>
                        setPars((cur) => cur.map((x, j) => (j === idx ? Math.max(MIN_PAR, Math.min(MAX_PAR, v)) : x)))
                      }
                    />
                  )
                })}
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <label htmlFor="course-notes" className="field-label">
            {t.courses.notes} <span className="font-normal text-ink-2">({t.common.optional})</span>
          </label>
          <textarea
            id="course-notes"
            className="input min-h-24"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={t.courses.notesPlaceholder}
          />
        </Card>

        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" variant="primary" size="lg" icon="check">
            {t.common.save}
          </Button>
          {!isNew && existing && (
            <>
              <Button variant="secondary" icon="archive" onClick={onArchive}>
                {existing.archived ? t.courses.unarchive : t.courses.archive}
              </Button>
              <Button variant="danger" icon="trash" onClick={onDelete}>
                {t.common.delete}
              </Button>
            </>
          )}
        </div>
        {!isNew && <p className="text-sm text-ink-2">{t.courses.archiveHint}</p>}
      </form>
    </>
  )
}
