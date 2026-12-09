import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { repo, type Course, type DraftState, type Round } from '../data/repository'
import type { HolesPlayed } from '../data/db'
import { useRepoQuery } from '../hooks/useRepo'
import {
  formatVsPar,
  holesCountFor,
  holesEntered,
  parsForHoles,
  roundTotal,
  subtotals,
  vsPar,
} from '../lib/scoring'
import { coursesByRecentUse, knownPartners } from '../lib/stats'
import { todayIso } from '../lib/format'
import { Button, ButtonLink, Card, EmptyState, PageHeader, Segmented, Toggle } from '../components/ui'
import { Icon } from '../components/Icon'
import { ScorecardEditor, type ScorecardEditorHandle } from '../components/ScorecardEditor'
import { vsParClass } from '../components/scorecardLayout'
import { DetailsSection } from '../components/DetailsSection'
import { useConfirm, useToast } from '../components/feedback'
import { useBadges } from '../components/BadgeCelebration'
import { t } from '../i18n/fr'

const defaultHoles = (c: Course): HolesPlayed => (c.holeCount === 18 ? '18' : '9')

function blankState(course: Course, date = todayIso()): DraftState {
  const holesPlayed = defaultHoles(course)
  const n = holesCountFor(holesPlayed)
  return {
    courseId: course.id,
    date,
    holesPlayed,
    parsSnapshot: parsForHoles(course.pars, holesPlayed),
    entryMode: 'holes',
    scores: Array(n).fill(null),
    putts: Array(n).fill(null),
    showPutts: false,
    totalScore: null,
    totalPutts: null,
    partners: [],
    notes: '',
    updatedAt: new Date().toISOString(),
  }
}

function stateFromRound(r: Round): DraftState {
  const n = r.parsSnapshot.length
  return {
    editingRoundId: r.id,
    courseId: r.courseId,
    date: r.date,
    holesPlayed: r.holesPlayed,
    parsSnapshot: r.parsSnapshot,
    entryMode: r.entryMode,
    scores: r.entryMode === 'holes' ? r.scores : Array(n).fill(null),
    putts: r.putts ?? Array(n).fill(null),
    showPutts: !!r.putts?.some((p) => p !== null),
    totalScore: r.totalScore ?? null,
    totalPutts: r.totalPutts ?? null,
    partners: r.partners ?? [],
    weather: r.weather,
    mood: r.mood,
    notes: r.notes ?? '',
    updatedAt: new Date().toISOString(),
  }
}

/** Le formulaire contient-il quelque chose qui mérite un brouillon ? */
function hasContent(s: DraftState): boolean {
  return (
    s.scores.some((x) => x !== null) ||
    s.putts.some((x) => x !== null) ||
    s.totalScore !== null ||
    s.partners.length > 0 ||
    !!s.weather ||
    !!s.mood ||
    s.notes.trim() !== ''
  )
}

export function RoundEntry() {
  const { id: editId } = useParams()
  const navigate = useNavigate()
  // ?parcours=<id> : parcours présélectionné (ex. juste après l'avoir créé depuis cet écran).
  const [params] = useSearchParams()
  const preselect = params.get('parcours')
  const confirm = useConfirm()
  const toast = useToast()
  const { checkNewBadges } = useBadges()

  const base = useRepoQuery(
    async (r) => ({
      courses: await r.listCourses({ includeArchived: true }),
      rounds: await r.listRounds(),
    }),
    [],
  )

  const [state, setState] = useState<DraftState | null>(null)
  const [initFor, setInitFor] = useState<string | null>(null)
  const [totalError, setTotalError] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const editorRef = useRef<ScorecardEditorHandle>(null)
  const saveRef = useRef<HTMLButtonElement>(null)
  const totalRef = useRef<HTMLInputElement>(null)
  const dirty = useRef(false)

  /* ---------- Initialisation (brouillon, partie à modifier, ou nouvelle) ---------- */
  const initKey = editId ?? `new:${preselect ?? ''}`
  useEffect(() => {
    if (!base || initFor === initKey) return
    let alive = true
    ;(async () => {
      const draft = await repo.getDraft()
      let next: DraftState | null = null
      if (editId) {
        if (draft?.editingRoundId === editId) next = draft
        else {
          const round = await repo.getRound(editId)
          if (round) next = stateFromRound(round)
        }
      } else if (draft && !draft.editingRoundId) {
        next = draft
      } else {
        const active = base.courses.filter((c) => !c.archived)
        const recent = coursesByRecentUse(base.rounds)
        const course =
          active.find((c) => c.id === preselect) ??
          recent.map((id) => active.find((c) => c.id === id)).find(Boolean) ??
          active[0]
        if (course) next = blankState(course)
      }
      if (!alive) return
      dirty.current = false
      setState(next)
      setInitFor(initKey)
    })()
    return () => {
      alive = false
    }
  }, [base, editId, initKey, initFor, preselect])

  /* ---------- Sauvegarde automatique du brouillon ---------- */
  useEffect(() => {
    if (!state || !dirty.current) return
    const h = setTimeout(() => {
      if (dirty.current && hasContent(state)) void repo.saveDraft({ ...state, updatedAt: new Date().toISOString() })
    }, 500)
    return () => clearTimeout(h)
  }, [state])

  const update = (patch: Partial<DraftState>) => {
    dirty.current = true
    setFormError(null)
    setState((s) => (s ? { ...s, ...patch } : s))
  }

  /* ---------- Données dérivées ---------- */
  const courseOptions = useMemo(() => {
    if (!base) return []
    const recent = coursesByRecentUse(base.rounds)
    const visible = base.courses.filter((c) => !c.archived || c.id === state?.courseId)
    return [...visible].sort((a, b) => {
      const ia = recent.indexOf(a.id)
      const ib = recent.indexOf(b.id)
      if (ia !== -1 || ib !== -1) return (ia === -1 ? 1e9 : ia) - (ib === -1 ? 1e9 : ib)
      return a.name.localeCompare(b.name, 'fr-CA')
    })
  }, [base, state?.courseId])

  const partnerSuggestions = useMemo(() => (base ? knownPartners(base.rounds) : []), [base])

  if (!base || initFor !== initKey) return <p className="text-ink-2">{t.common.loading}</p>

  if (!state) {
    if (editId) return <p className="text-ink-2">{t.common.notFound}</p>
    return (
      <>
        <PageHeader title={t.entry.title} />
        <EmptyState
          icon="flag"
          text={t.entry.noCourses}
          action={
            <ButtonLink to="/parcours/nouveau?retour=partie" variant="cta" icon="plus">
              {t.entry.addCourseFirst}
            </ButtonLink>
          }
        />
      </>
    )
  }

  const course = base.courses.find((c) => c.id === state.courseId)
  const pars = state.parsSnapshot
  const n = pars.length
  const parTotal = pars.reduce((a, b) => a + b, 0)
  const totalMin = Math.max(1, parTotal - 10)
  const totalMax = parTotal + 60

  const live = {
    entryMode: state.entryMode,
    scores: state.scores,
    parsSnapshot: pars,
    holesPlayed: state.holesPlayed,
    shortened: false,
    totalScore: state.totalScore ?? undefined,
  }
  const liveTotal = roundTotal(live)
  const liveVsPar = vsPar(live)
  const liveSubs = subtotals(state.scores, pars, state.holesPlayed)
  const entered = holesEntered(state.scores)

  /* ---------- Changements de parcours / trous ---------- */
  const changeCourse = (id: string) => {
    const c = base.courses.find((x) => x.id === id)
    if (!c) return
    const holesPlayed = c.holeCount === 18 && state.holesPlayed !== '9' ? state.holesPlayed : defaultHoles(c)
    const newPars = parsForHoles(c.pars, holesPlayed)
    const sameLen = newPars.length === state.scores.length
    update({
      courseId: id,
      holesPlayed,
      parsSnapshot: newPars,
      scores: sameLen ? state.scores : Array(newPars.length).fill(null),
      putts: sameLen ? state.putts : Array(newPars.length).fill(null),
    })
  }

  const changeHoles = (h: HolesPlayed) => {
    if (!course) return
    const newPars = parsForHoles(course.pars, h)
    const m = newPars.length
    // On conserve les scores déjà entrés pour les trous communs.
    const remap = (arr: (number | null)[]) => {
      const byHole = new Map<number, number | null>()
      const offOld = state.holesPlayed === 'back9' ? 9 : 0
      arr.forEach((v, i) => byHole.set(i + offOld, v))
      const offNew = h === 'back9' ? 9 : 0
      return Array.from({ length: m }, (_, i) => byHole.get(i + offNew) ?? null)
    }
    update({ holesPlayed: h, parsSnapshot: newPars, scores: remap(state.scores), putts: remap(state.putts) })
  }

  /* ---------- Enregistrement ---------- */
  const save = async (another: boolean) => {
    if (!course) {
      setFormError(t.entry.chooseCourseFirst)
      return
    }
    let shortened = false
    if (state.entryMode === 'holes') {
      if (entered === 0) {
        setFormError(t.entry.noScores)
        editorRef.current?.focusFirst()
        return
      }
      if (entered < n) {
        const ok = await confirm({
          title: t.entry.shortenedTitle,
          text: t.entry.shortenedText(n - entered),
          confirmLabel: t.entry.shortenedConfirm,
          cancelLabel: t.entry.shortenedCancel,
        })
        if (!ok) {
          editorRef.current?.focusHole(state.scores.findIndex((s) => s === null))
          return
        }
        shortened = true
      }
    } else {
      const v = state.totalScore
      if (v === null || v < totalMin || v > totalMax) {
        setTotalError(t.entry.totalScoreInvalid(totalMin, totalMax))
        totalRef.current?.focus()
        return
      }
    }

    // Plus de brouillon automatique à partir d'ici : la partie est enregistrée.
    dirty.current = false
    const hasPutts = state.showPutts && state.putts.some((p) => p !== null)
    const original = state.editingRoundId ? await repo.getRound(state.editingRoundId) : undefined
    const round: Parameters<typeof repo.saveRound>[0] = {
      id: state.editingRoundId,
      createdAt: original?.createdAt,
      courseId: course.id,
      courseNameSnapshot: course.name,
      date: state.date || todayIso(),
      holesPlayed: state.holesPlayed,
      parsSnapshot: pars,
      entryMode: state.entryMode,
      scores: state.entryMode === 'holes' ? state.scores : [],
      putts: state.entryMode === 'holes' && hasPutts ? state.putts : undefined,
      totalScore: state.entryMode === 'total' ? state.totalScore! : undefined,
      totalPutts: state.entryMode === 'total' && state.totalPutts !== null ? state.totalPutts : undefined,
      shortened,
      partners: state.partners.length ? state.partners : undefined,
      weather: state.weather,
      mood: state.mood,
      notes: state.notes.trim() || undefined,
      status: 'complete',
    }
    const saved = await repo.saveRound(round)
    await repo.clearDraft()
    void checkNewBadges()

    if (another) {
      const next = blankState(course, state.date)
      setState({
        ...next,
        holesPlayed: state.holesPlayed,
        parsSnapshot: pars,
        scores: Array(n).fill(null),
        putts: Array(n).fill(null),
        entryMode: state.entryMode,
        showPutts: state.showPutts,
      })
      toast(t.entry.savedAnother)
      if (editId) navigate('/nouvelle-partie')
      setInitFor('new')
      setTimeout(() => {
        if (state.entryMode === 'holes') editorRef.current?.focusFirst()
        else totalRef.current?.focus()
      }, 50)
    } else {
      toast(t.entry.saved)
      navigate(`/parties/${saved.id}`, { replace: true })
    }
  }

  const resetCard = async () => {
    const ok = await confirm({ title: t.entry.resetConfirm, confirmLabel: t.entry.resetCard, danger: true })
    if (!ok) return
    if (state.editingRoundId) {
      await repo.clearDraft()
      navigate(`/parties/${state.editingRoundId}`)
      return
    }
    await repo.clearDraft()
    dirty.current = false
    setState(course ? blankState(course, state.date) : state)
  }

  const holesOptions: { value: HolesPlayed; label: string }[] =
    course?.holeCount === 18
      ? [
          { value: '18', label: t.entry.holes18 },
          { value: 'front9', label: t.entry.front9 },
          { value: 'back9', label: t.entry.back9 },
        ]
      : [{ value: '9', label: t.entry.holes9 }]

  return (
    <>
      <PageHeader
        title={state.editingRoundId ? t.entry.editTitle : t.entry.title}
        back={state.editingRoundId ? `/parties/${state.editingRoundId}` : undefined}
      />

      <div className="flex flex-col gap-4">
        {/* ---------- En-tête : parcours, date, trous, mode ---------- */}
        <Card>
          <div className="grid gap-5 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <div>
              <label htmlFor="course" className="field-label">
                {t.entry.course}
              </label>
              <select
                id="course"
                className="input text-lg"
                value={state.courseId}
                onChange={(e) => changeCourse(e.target.value)}
              >
                {courseOptions.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} — {t.common.holes(c.holeCount)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="date" className="field-label">
                {t.entry.date}
              </label>
              <input
                id="date"
                type="date"
                className="input text-lg"
                value={state.date}
                max={todayIso()}
                onChange={(e) => update({ date: e.target.value })}
              />
            </div>
          </div>
          <div className="mt-5 flex flex-wrap gap-x-8 gap-y-4">
            {holesOptions.length > 1 && (
              <Segmented
                name="holes"
                label={t.entry.holesPlayed}
                value={state.holesPlayed}
                options={holesOptions}
                onChange={changeHoles}
              />
            )}
            <Segmented
              name="mode"
              label={t.entry.mode}
              value={state.entryMode}
              options={[
                { value: 'holes', label: t.entry.modeCard },
                { value: 'total', label: t.entry.modeTotal },
              ]}
              onChange={(m) => update({ entryMode: m })}
            />
          </div>
        </Card>

        {/* ---------- Carte de pointage ou total ---------- */}
        {state.entryMode === 'holes' ? (
          <Card tight>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-bold">{t.entry.modeCard}</h2>
              <Toggle
                checked={state.showPutts}
                onChange={(v) => update({ showPutts: v })}
                label={t.entry.addPutts}
              />
            </div>
            <ScorecardEditor
              ref={editorRef}
              holesPlayed={state.holesPlayed}
              pars={pars}
              scores={state.scores}
              putts={state.putts}
              showPutts={state.showPutts}
              onScoresChange={(s) => update({ scores: s })}
              onPuttsChange={(p) => update({ putts: p })}
              onComplete={() => saveRef.current?.focus()}
            />
            <p className="mt-4 flex items-start gap-2 text-[0.95rem] text-ink-2">
              <Icon name="info" size={20} className="mt-0.5 shrink-0" />
              {t.entry.keyboardHint}
            </p>
          </Card>
        ) : (
          <Card>
            <div className="flex flex-wrap gap-6">
              <div>
                <label htmlFor="total" className="field-label">
                  {t.entry.totalScore}
                </label>
                <input
                  id="total"
                  ref={totalRef}
                  type="number"
                  inputMode="numeric"
                  min={totalMin}
                  max={totalMax}
                  className="input font-display h-20 w-44 text-center text-[2.6rem] font-bold"
                  value={state.totalScore ?? ''}
                  onChange={(e) => {
                    setTotalError(null)
                    update({ totalScore: e.target.value === '' ? null : Number(e.target.value) })
                  }}
                  aria-invalid={!!totalError}
                  aria-describedby="total-hint"
                />
                <p id="total-hint" className={`mt-1.5 ${totalError ? 'font-semibold text-danger' : 'text-ink-2'}`}>
                  {totalError ?? t.entry.totalScoreHint(parTotal)}
                </p>
              </div>
              <div>
                <label htmlFor="total-putts" className="field-label">
                  {t.entry.totalPutts} <span className="font-normal text-ink-2">({t.common.optional})</span>
                </label>
                <input
                  id="total-putts"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={99}
                  className="input font-display h-20 w-36 text-center text-[2rem] font-bold"
                  value={state.totalPutts ?? ''}
                  onChange={(e) => update({ totalPutts: e.target.value === '' ? null : Number(e.target.value) })}
                />
              </div>
            </div>
          </Card>
        )}

        {/* ---------- Détails facultatifs ---------- */}
        <DetailsSection
          partners={state.partners}
          suggestions={partnerSuggestions}
          weather={state.weather}
          mood={state.mood}
          notes={state.notes}
          onChange={update}
        />

        {/* ---------- Barre de résumé + enregistrement (collante) ---------- */}
        {/* -mb-8 : sous la barre, on garde le même écart (bottom-4) que quand elle flotte, sans espace en trop qui ferait défiler. */}
        <div className="z-30 md:sticky md:bottom-4 md:-mb-8">
          <div className="card flex flex-wrap items-center gap-x-6 gap-y-3 border-green/30 px-4 py-3 shadow-[0_6px_24px_rgba(20,63,40,0.12)] md:px-5">
            <dl className="flex flex-wrap gap-x-5 gap-y-2" aria-live="polite">
              <SummaryItem label={t.entry.summaryTotal} value={liveTotal ?? '–'} big />
              <SummaryItem
                label={t.entry.summaryVsPar}
                value={<span className={vsParClass(liveVsPar)}>{formatVsPar(liveVsPar)}</span>}
                big
              />
              {state.entryMode === 'holes' && (
                <>
                  {liveSubs.aller && state.holesPlayed === '18' && (
                    <SummaryItem label={t.entry.summaryOut} value={liveSubs.aller.score ?? '–'} />
                  )}
                  {liveSubs.retour && state.holesPlayed === '18' && (
                    <SummaryItem label={t.entry.summaryIn} value={liveSubs.retour.score ?? '–'} />
                  )}
                  <SummaryItem label={t.entry.summaryEntered} value={t.entry.summaryEnteredValue(entered, n)} />
                </>
              )}
            </dl>
            <div className="ml-auto flex flex-wrap items-center gap-2">
              {formError && (
                <p role="alert" className="font-semibold text-danger">
                  {formError}
                </p>
              )}
              <Button variant="ghost" onClick={resetCard}>
                {state.editingRoundId ? t.entry.cancelEdit : t.entry.resetCard}
              </Button>
              <Button variant="secondary" icon="plus" onClick={() => save(true)}>
                {t.entry.saveAndAnother}
              </Button>
              <button
                ref={saveRef}
                type="button"
                onClick={() => save(false)}
                className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-yellow-dark/40 bg-yellow px-5 text-lg font-bold text-ink transition-[background-color,transform] duration-200 hover:bg-yellow-dark active:translate-y-px"
              >
                <Icon name="check" />
                {t.entry.save}
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}

function SummaryItem({ label, value, big }: { label: string; value: ReactNode; big?: boolean }) {
  return (
    <div>
      <dt className="text-[0.85rem] font-semibold text-ink-2">{label}</dt>
      <dd className={`font-display leading-none font-bold ${big ? 'text-[2rem]' : 'mt-1 text-xl'}`}>{value}</dd>
    </div>
  )
}
