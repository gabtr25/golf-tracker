import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { Button } from './ui'
import { Icon } from './Icon'
import { t } from '../i18n/fr'

/* ---------------- Dialogue de confirmation ---------------- */

export interface ConfirmOptions {
  title: string
  text?: string
  confirmLabel?: string
  cancelLabel?: string
  danger?: boolean
}

type ConfirmFn = (opts: ConfirmOptions) => Promise<boolean>

const ConfirmCtx = createContext<ConfirmFn>(async () => false)
const ToastCtx = createContext<(msg: string) => void>(() => {})

// eslint-disable-next-line react-refresh/only-export-components
export const useConfirm = () => useContext(ConfirmCtx)
// eslint-disable-next-line react-refresh/only-export-components
export const useToast = () => useContext(ToastCtx)

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const resolver = useRef<((v: boolean) => void) | null>(null)
  const [opts, setOpts] = useState<ConfirmOptions | null>(null)
  const [toast, setToast] = useState<{ id: number; msg: string } | null>(null)

  const confirm = useCallback<ConfirmFn>((o) => {
    setOpts(o)
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve
    })
  }, [])

  useEffect(() => {
    const d = dialogRef.current
    if (opts && d && !d.open) d.showModal()
  }, [opts])

  const close = (v: boolean) => {
    dialogRef.current?.close()
    resolver.current?.(v)
    resolver.current = null
    setOpts(null)
  }

  const showToast = useCallback((msg: string) => setToast({ id: Date.now(), msg }), [])

  useEffect(() => {
    if (!toast) return
    const h = setTimeout(() => setToast(null), 3200)
    return () => clearTimeout(h)
  }, [toast])

  return (
    <ConfirmCtx.Provider value={confirm}>
      <ToastCtx.Provider value={showToast}>
        {children}

        <dialog
          ref={dialogRef}
          onCancel={(e) => {
            e.preventDefault()
            close(false)
          }}
          className="m-auto w-[min(92vw,480px)] rounded-[20px] border border-line bg-white p-0 text-ink backdrop:bg-ink/40"
          aria-labelledby="confirm-title"
        >
          {opts && (
            <div className="p-6">
              <h2 id="confirm-title" className="text-2xl font-bold">
                {opts.title}
              </h2>
              {opts.text && <p className="mt-3 text-ink-2">{opts.text}</p>}
              <div className="mt-6 flex flex-wrap justify-end gap-3">
                <Button variant="secondary" onClick={() => close(false)} autoFocus>
                  {opts.cancelLabel ?? t.common.cancel}
                </Button>
                <Button variant={opts.danger ? 'danger' : 'primary'} onClick={() => close(true)}>
                  {opts.confirmLabel ?? t.common.confirm}
                </Button>
              </div>
            </div>
          )}
        </dialog>

        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex justify-center px-4 md:bottom-8"
        >
          {toast && (
            <div
              key={toast.id}
              className="pointer-events-auto flex items-center gap-2 rounded-2xl bg-green-dark px-5 py-3 font-semibold text-white shadow-lg"
            >
              <Icon name="check" size={20} className="text-yellow" />
              {toast.msg}
            </div>
          )}
        </div>
      </ToastCtx.Provider>
    </ConfirmCtx.Provider>
  )
}
