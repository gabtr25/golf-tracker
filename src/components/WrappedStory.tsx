import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { WrappedData, SlideId } from '../lib/wrapped'
import { wrappedSlides } from '../lib/wrapped'
import { STORY_SLIDE_MS } from '../config'
import { formatDate, formatDecimal, formatInt, formatVsParDecimal, monthName, weekdayName } from '../lib/format'
import { BadgeIcon } from './BadgeIcon'
import { Icon } from './Icon'
import { t } from '../i18n/fr'

const s = t.story

function useReducedMotion() {
  const query = '(prefers-reduced-motion: reduce)'
  const [reduced, setReduced] = useState(() => window.matchMedia?.(query).matches ?? false)
  useEffect(() => {
    const m = window.matchMedia?.(query)
    if (!m) return
    const on = () => setReduced(m.matches)
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [])
  return reduced
}

/** Nombre qui monte de 0 à sa valeur à l'entrée de la diapositive. */
function CountUp({ value, digits = 0, reduced }: { value: number; digits?: number; reduced: boolean }) {
  const [shown, setShown] = useState(reduced ? value : 0)
  useEffect(() => {
    if (reduced) {
      setShown(value)
      return
    }
    let raf = 0
    const start = performance.now()
    const dur = 1100
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / dur)
      const eased = 1 - Math.pow(1 - p, 3)
      setShown(value * eased)
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [value, reduced])
  const text = digits ? formatDecimal(shown, digits) : formatInt(shown)
  // La valeur finale est lue par les lecteurs d'écran, pas le décompte.
  return (
    <>
      <span aria-hidden="true">{text}</span>
      <span className="sr-only">{digits ? formatDecimal(value, digits) : formatInt(value)}</span>
    </>
  )
}

/* ------------------------------------------------------------------ */
/* Briques visuelles                                                   */
/* ------------------------------------------------------------------ */

const Kicker = ({ children }: { children: ReactNode }) => (
  <p className="text-lg font-semibold tracking-wide text-[#F2C14E] uppercase md:text-xl">{children}</p>
)

const Huge = ({ children, size = 'xl' }: { children: ReactNode; size?: 'xl' | 'lg' | 'md' }) => (
  <div
    className={`font-display leading-[0.9] font-bold text-[#F2C14E] tabular-nums ${
      size === 'xl'
        ? 'text-[6.5rem] md:text-[10rem]'
        : size === 'lg'
          ? 'text-[4.2rem] md:text-[6.5rem]'
          : 'text-[3rem] md:text-[4.2rem]'
    }`}
  >
    {children}
  </div>
)

const Label = ({ children }: { children: ReactNode }) => (
  <p className="mt-2 text-xl text-white/90 md:text-2xl">{children}</p>
)

function Fact({ value, label }: { value: ReactNode; label: ReactNode }) {
  return (
    <div>
      <div className="font-display text-[2.6rem] leading-none font-bold text-white tabular-nums md:text-[3.6rem]">
        {value}
      </div>
      <p className="mt-1.5 text-lg text-white/80">{label}</p>
    </div>
  )
}

function deltaText(delta: number, prevYear: number) {
  const r = Math.round(delta * 10) / 10
  if (Math.abs(r) < 0.1) return s.vsPrevSame(prevYear)
  const txt = Number.isInteger(r) ? formatVsParDecimal(r, 0) : formatVsParDecimal(r, 1)
  return r < 0 ? s.vsPrev(txt, prevYear) : s.vsPrevWorse(txt, prevYear)
}

/* ------------------------------------------------------------------ */
/* Diapositives                                                        */
/* ------------------------------------------------------------------ */

function Slide({
  id,
  w,
  reduced,
  onReplay,
  onClose,
}: {
  id: SlideId
  w: WrappedData
  reduced: boolean
  onReplay: () => void
  onClose: () => void
}) {
  const N = (v: number, digits = 0) => <CountUp value={v} digits={digits} reduced={reduced} />

  switch (id) {
    case 'intro':
      return (
        <>
          <Kicker>{s.introKicker}</Kicker>
          <h2 className="font-display mt-4 text-[3.4rem] leading-[0.95] font-bold md:text-[6rem]">
            {s.introTitle(w.year).replace(String(w.year), '').trim()}
            <span className="block text-[#F2C14E]">{w.year}</span>
          </h2>
          <p className="mt-8 max-w-md text-xl text-white/85 md:text-2xl">{s.introText}</p>
        </>
      )

    case 'volume':
      return (
        <>
          <Kicker>{s.volumeTitle}</Kicker>
          <div className="mt-4">
            <Huge>{N(w.volume.rounds)}</Huge>
            <Label>{s.rounds(w.volume.rounds)}</Label>
          </div>
          <div className="mt-10 grid grid-cols-1 gap-7 sm:grid-cols-3 sm:gap-10">
            <Fact value={N(w.volume.holes)} label={s.holes(w.volume.holes)} />
            <Fact value={N(w.volume.strokes)} label={s.strokes} />
            {w.volume.km > 0 && <Fact value={N(w.volume.km)} label={s.kmLabel} />}
          </div>
        </>
      )

    case 'score': {
      const sc = w.score!
      return (
        <>
          <Kicker>{s.scoreTitle}</Kicker>
          {sc.avg18 !== null ? (
            <div className="mt-4">
              <Huge>{N(sc.avg18, 1)}</Huge>
              <Label>{s.avg18}</Label>
            </div>
          ) : (
            sc.avg9 !== null && (
              <div className="mt-4">
                <Huge>{N(sc.avg9, 1)}</Huge>
                <Label>{s.avg9}</Label>
              </div>
            )
          )}
          {sc.delta !== null && sc.prevYear !== null && (
            <p className="mt-8 inline-block rounded-full bg-[#F2C14E] px-5 py-2 text-xl font-bold text-[#143F28] md:text-2xl">
              {deltaText(sc.delta, sc.prevYear)}
            </p>
          )}
          <div className="mt-10 grid grid-cols-2 gap-8 sm:max-w-xl">
            {sc.best18 !== null && <Fact value={N(sc.best18)} label={s.best18} />}
            {sc.avg18 !== null && sc.avg9 !== null && <Fact value={N(sc.avg9, 1)} label={s.avg9} />}
          </div>
        </>
      )
    }

    case 'holes': {
      const h = w.holes!
      return (
        <>
          <Kicker>{s.holesTitle}</Kicker>
          <div className="mt-6 grid grid-cols-1 gap-8 sm:grid-cols-3">
            <div>
              <Huge size="lg">{N(h.birdiesOrBetter)}</Huge>
              <Label>{s.birdies(h.birdiesOrBetter)}</Label>
            </div>
            <div>
              <Huge size="lg">{N(h.pars)}</Huge>
              <Label>{s.pars(h.pars)}</Label>
            </div>
            {h.bestParStreak > 1 && (
              <div>
                <Huge size="lg">{N(h.bestParStreak)}</Huge>
                <Label>{s.streak}</Label>
              </div>
            )}
          </div>
          {h.mostPars && h.mostPars.pars > 1 && (
            <p className="mt-10 max-w-2xl text-xl text-white/90 md:text-2xl">
              {s.mostPars(h.mostPars.pars, h.mostPars.courseName, formatDate(h.mostPars.date))}
            </p>
          )}
        </>
      )
    }

    case 'courses': {
      const c = w.courses!
      return (
        <>
          <Kicker>{s.coursesTitle}</Kicker>
          <div className="mt-6 flex flex-col gap-8">
            {c.happy && (
              <div>
                <p className="text-lg text-white/75">{s.happy}</p>
                <p className="font-display text-[2.2rem] leading-tight font-bold text-[#F2C14E] md:text-[3.2rem]">
                  {c.happy.name}
                </p>
                {c.happy.avgVsParPerHole !== null && (
                  <p className="text-lg text-white/85">{s.perHole(formatVsParDecimal(c.happy.avgVsParPerHole, 2))}</p>
                )}
              </div>
            )}
            {c.nemesis && (
              <div>
                <p className="text-lg text-white/75">{s.nemesis}</p>
                <p className="font-display text-[2rem] leading-tight font-bold text-white md:text-[2.8rem]">
                  {c.nemesis.name}
                </p>
                {c.nemesis.avgVsParPerHole !== null && (
                  <p className="text-lg text-white/85">{s.perHole(formatVsParDecimal(c.nemesis.avgVsParPerHole, 2))}</p>
                )}
              </div>
            )}
            {c.cursed && (
              <div>
                <p className="text-lg text-white/75">{s.cursed}</p>
                <p className="text-xl font-semibold text-white md:text-2xl">
                  {s.holeLine(c.cursed.hole, c.cursed.courseName, formatDecimal(c.cursed.avgScore), c.cursed.par)}
                </p>
              </div>
            )}
            {c.favorite && (
              <div>
                <p className="text-lg text-white/75">{s.favorite}</p>
                <p className="text-xl font-semibold text-white md:text-2xl">
                  {s.holeLine(c.favorite.hole, c.favorite.courseName, formatDecimal(c.favorite.avgScore), c.favorite.par)}
                </p>
              </div>
            )}
          </div>
        </>
      )
    }

    case 'rhythm': {
      const r = w.rhythm!
      return (
        <>
          <Kicker>{s.rhythmTitle}</Kicker>
          <ul className="mt-6 flex flex-col gap-7">
            {r.busiestMonth && (
              <li>
                <Huge size="md">{cap(monthName(r.busiestMonth.month))}</Huge>
                <Label>{s.busiestMonthLabel(r.busiestMonth.rounds)}</Label>
              </li>
            )}
            {r.longestGapDays !== null && (
              <li>
                <Huge size="md">
                  {N(r.longestGapDays)} <span className="text-[0.5em]">{s.days}</span>
                </Huge>
                <Label>{s.longestGapLabel}</Label>
              </li>
            )}
            {r.topWeekday !== null && (
              <li>
                <Label>
                  {s.topWeekdayLabel}{' '}
                  <span className="font-display text-[1.6em] font-bold text-[#F2C14E]">{weekdayName(r.topWeekday)}</span>
                </Label>
              </li>
            )}
          </ul>
        </>
      )
    }

    case 'badges':
      return (
        <>
          <Kicker>{s.badgesTitle(w.badges.length)}</Kicker>
          <ul className="mt-8 grid grid-cols-2 gap-x-6 gap-y-7 sm:grid-cols-3 lg:grid-cols-4">
            {w.badges.map((b) => (
              <li key={b.id} className="flex flex-col items-center text-center">
                <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[#F2C14E] text-[#143F28] md:h-20 md:w-20">
                  <BadgeIcon icon={b.icon} size={38} />
                </span>
                <span className="mt-2 text-base leading-snug font-semibold md:text-lg">{b.name}</span>
              </li>
            ))}
          </ul>
        </>
      )

    case 'outro':
      return (
        <>
          <h2 className="font-display text-[3.2rem] leading-[0.95] font-bold text-[#F2C14E] md:text-[5.5rem]">
            {s.outroTitle}
          </h2>
          <p className="mt-6 max-w-md text-xl text-white/85 md:text-2xl">{s.outroText}</p>
          <div className="pointer-events-auto mt-10 flex flex-wrap gap-4">
            <button
              type="button"
              onClick={onReplay}
              className="inline-flex min-h-14 items-center gap-2.5 rounded-2xl bg-[#F2C14E] px-6 text-lg font-bold text-[#143F28] hover:bg-[#ffd36b]"
            >
              <Icon name="replay" size={22} />
              {s.replay}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-14 items-center gap-2.5 rounded-2xl border-2 border-white/60 px-6 text-lg font-bold text-white hover:bg-white/10"
            >
              {t.common.close}
            </button>
          </div>
        </>
      )
  }
}

const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1)

/* ------------------------------------------------------------------ */
/* Lecteur                                                             */
/* ------------------------------------------------------------------ */

export function WrappedStory({ data, onClose }: { data: WrappedData; onClose: () => void }) {
  const slides = wrappedSlides(data)
  const [idx, setIdx] = useState(0)
  const [paused, setPaused] = useState(false)
  const [run, setRun] = useState(0) // relance l'animation des barres (Revoir)
  const reduced = useReducedMotion()
  const closeRef = useRef<HTMLButtonElement>(null)
  const last = slides.length - 1
  const autoplay = !reduced && !paused && idx < last

  const next = useCallback(() => setIdx((i) => Math.min(last, i + 1)), [last])
  const prev = useCallback(() => setIdx((i) => Math.max(0, i - 1)), [])
  const replay = useCallback(() => {
    setIdx(0)
    setPaused(false)
    setRun((r) => r + 1)
  }, [])

  // Focus, défilement de la page bloqué, focus rendu à la fermeture.
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeRef.current?.focus()
    return () => {
      document.body.style.overflow = overflow
      before?.focus?.()
    }
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
      } else if (e.key === 'ArrowRight') {
        e.preventDefault()
        next()
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        prev()
      } else if (e.key === ' ') {
        // Espace = suivant (sauf sur un bouton de l'outro, qui garde son comportement).
        const el = document.activeElement
        if (el instanceof HTMLButtonElement && el.dataset.storyNav !== 'true') return
        e.preventDefault()
        next()
      } else if (e.key === 'Tab') {
        // Piège de focus simple dans le lecteur.
        const root = document.getElementById('wrapped-story')
        const items = root?.querySelectorAll<HTMLElement>('button:not([disabled])')
        if (!items?.length) return
        const first = items[0]
        const lastEl = items[items.length - 1]
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          lastEl.focus()
        } else if (!e.shiftKey && document.activeElement === lastEl) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [next, prev, onClose])

  return createPortal(
    <div
      id="wrapped-story"
      role="dialog"
      aria-modal="true"
      aria-label={s.introTitle(data.year)}
      className="fixed inset-0 z-[900] flex flex-col overflow-hidden bg-[#143F28] text-white select-none"
    >
      {/* Barres de progression + commandes */}
      <div className="relative z-20 px-4 pt-4 md:px-10 md:pt-6">
        <div className="flex gap-1.5" aria-hidden="true">
          {slides.map((sid, i) => (
            <div key={`${sid}-${run}`} className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/25">
              {i < idx || (i === idx && (reduced || idx === last)) ? (
                <div className="h-full w-full bg-white" />
              ) : i === idx ? (
                <div
                  key={`fill-${idx}-${run}`}
                  className="story-fill h-full w-full bg-white"
                  style={{ animationDuration: `${STORY_SLIDE_MS}ms`, animationPlayState: autoplay ? 'running' : 'paused' }}
                  onAnimationEnd={next}
                />
              ) : null}
            </div>
          ))}
        </div>
        <div className="mt-3 flex items-center justify-between">
          <span className="text-sm text-white/70" aria-live="polite">
            {s.slideOf(idx + 1, slides.length)}
          </span>
          <div className="flex gap-2">
            {!reduced && idx < last && (
              <button
                type="button"
                data-story-nav="true"
                onClick={() => setPaused((p) => !p)}
                aria-label={paused ? s.play : s.pause}
                aria-pressed={paused}
                className="flex h-11 w-11 items-center justify-center rounded-full text-white hover:bg-white/15"
              >
                <Icon name={paused ? 'play' : 'pause'} size={22} />
              </button>
            )}
            <button
              ref={closeRef}
              type="button"
              data-story-nav="true"
              onClick={onClose}
              aria-label={s.close}
              className="flex h-11 w-11 items-center justify-center rounded-full text-white hover:bg-white/15"
            >
              <Icon name="x" size={24} />
            </button>
          </div>
        </div>
      </div>

      {/* Zones de clic : moitié gauche = précédent, moitié droite = suivant */}
      <div className="absolute inset-0 z-0 flex">
        <button
          type="button"
          tabIndex={-1}
          aria-label={s.previous}
          className="h-full w-1/2 cursor-w-resize focus:outline-none"
          onClick={prev}
        />
        <button
          type="button"
          tabIndex={-1}
          aria-label={s.next}
          className="h-full w-1/2 cursor-e-resize focus:outline-none"
          onClick={next}
        />
      </div>

      {/* Contenu : ne capte pas les clics (sauf ses boutons) */}
      <div className="pointer-events-none relative z-10 flex flex-1 items-center overflow-y-auto">
        <div key={`${slides[idx]}-${run}`} className="story-enter mx-auto w-full max-w-5xl px-6 py-8 md:px-16">
          <Slide id={slides[idx]} w={data} reduced={reduced} onReplay={replay} onClose={onClose} />
        </div>
      </div>

      {/* Navigation visible au clavier / lecteurs d'écran */}
      <div className="relative z-20 flex justify-between px-4 pb-4 md:px-10 md:pb-6">
        <button
          type="button"
          data-story-nav="true"
          onClick={prev}
          disabled={idx === 0}
          aria-label={s.previous}
          className="flex h-11 w-11 items-center justify-center rounded-full text-white/80 hover:bg-white/15 disabled:opacity-0"
        >
          <Icon name="chevronLeft" size={26} />
        </button>
        <button
          type="button"
          data-story-nav="true"
          onClick={next}
          disabled={idx === last}
          aria-label={s.next}
          className="flex h-11 w-11 items-center justify-center rounded-full text-white/80 hover:bg-white/15 disabled:opacity-0"
        >
          <Icon name="chevronRight" size={26} />
        </button>
      </div>
    </div>,
    document.body,
  )
}
