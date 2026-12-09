import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { repo } from '../data/repository'
import { evaluateBadges, newlyUnlocked, type Badge } from '../lib/badges'
import { BadgeMedal } from './BadgeIcon'
import { Button } from './ui'
import { t } from '../i18n/fr'

interface BadgeCtx {
  /** À appeler après l'enregistrement d'une partie : fête les nouveaux badges. */
  checkNewBadges: () => Promise<void>
  /** Marque en silence tous les badges débloqués comme vus (import, données de démo). */
  syncSilently: () => Promise<void>
}

const Ctx = createContext<BadgeCtx>({ checkNewBadges: async () => {}, syncSilently: async () => {} })
// eslint-disable-next-line react-refresh/only-export-components
export const useBadges = () => useContext(Ctx)

async function currentBadges() {
  const [rounds, courses] = await Promise.all([repo.listRounds(), repo.listCourses({ includeArchived: true })])
  return evaluateBadges(rounds, courses)
}

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** Confettis dessinés dans un canevas placé DANS la boîte de dialogue (couche supérieure du navigateur). */
async function celebrate(canvas: HTMLCanvasElement | null) {
  if (prefersReducedMotion() || !canvas) return
  try {
    const confetti = (await import('canvas-confetti')).default.create(canvas, { resize: true })
    const colors = ['#F2C14E', '#1E5B3A', '#2F6FD1', '#FFFFFF']
    confetti({ particleCount: 70, spread: 70, startVelocity: 35, origin: { y: 0.35 }, colors })
    setTimeout(
      () => confetti({ particleCount: 40, spread: 100, startVelocity: 25, origin: { y: 0.3 }, colors }),
      250,
    )
  } catch {
    /* hors ligne avant le premier chargement : pas de confettis, pas grave */
  }
}

export function BadgeProvider({ children }: { children: ReactNode }) {
  const [fresh, setFresh] = useState<Badge[]>([])
  const dialogRef = useRef<HTMLDialogElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const busy = useRef(false)

  const syncSilently = useCallback(async () => {
    const unlocked = (await currentBadges()).filter((b) => b.unlocked).map((b) => b.id)
    await repo.markBadgesSeen(unlocked)
  }, [])

  // Premier lancement avec des données existantes : tout marquer comme vu, sans fête.
  useEffect(() => {
    ;(async () => {
      if ((await repo.getSeenBadges()) === null) await syncSilently()
    })()
  }, [syncSilently])

  const checkNewBadges = useCallback(async () => {
    if (busy.current) return
    busy.current = true
    try {
      const seen = (await repo.getSeenBadges()) ?? []
      const news = newlyUnlocked(await currentBadges(), seen)
      if (news.length) setFresh(news)
    } finally {
      busy.current = false
    }
  }, [])

  useEffect(() => {
    const d = dialogRef.current
    if (fresh.length && d && !d.open) {
      d.showModal()
      void celebrate(canvasRef.current)
    }
  }, [fresh])

  const close = async () => {
    const ids = fresh.map((b) => b.id)
    dialogRef.current?.close()
    setFresh([])
    await repo.markBadgesSeen(ids)
  }

  return (
    <Ctx.Provider value={{ checkNewBadges, syncSilently }}>
      {children}
      <dialog
        ref={dialogRef}
        onCancel={(e) => {
          e.preventDefault()
          void close()
        }}
        aria-labelledby="badge-title"
        className="m-auto w-[min(92vw,520px)] rounded-[20px] border border-line bg-white p-0 text-ink backdrop:bg-ink/50"
      >
        <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none fixed inset-0 h-screen w-screen" />
        {fresh.length > 0 && (
          <div className="relative p-6 text-center md:p-8">
            <h2 id="badge-title" className="text-[1.9rem] font-bold text-green">
              {fresh.length > 1 ? t.badges.newTitleMany(fresh.length) : t.badges.newTitle}
            </h2>
            <ul className={`mt-6 flex flex-col gap-5 ${fresh.length > 1 ? 'text-left' : 'items-center'}`}>
              {fresh.map((b) => (
                <li key={b.id} className={`flex gap-4 ${fresh.length > 1 ? 'items-center' : 'flex-col items-center'}`}>
                  <BadgeMedal icon={b.icon} unlocked size={fresh.length > 1 ? 'md' : 'lg'} />
                  <div>
                    <div className="font-display text-xl font-bold">{b.name}</div>
                    <p className="text-ink-2">{b.description}</p>
                  </div>
                </li>
              ))}
            </ul>
            <Button variant="cta" size="lg" className="mt-7" onClick={() => void close()} autoFocus>
              {t.badges.newClose}
            </Button>
          </div>
        )}
      </dialog>
    </Ctx.Provider>
  )
}
