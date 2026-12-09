import { Component, type ErrorInfo, type ReactNode } from 'react'
import { t } from '../i18n/fr'

interface State {
  error: Error | null
}

/**
 * Filet de sécurité global : si une page plante, on affiche un message rassurant
 * plutôt qu'un écran blanc. Les données (IndexedDB) ne sont pas touchées.
 * Volontairement autonome (pas de routeur, pas de contexte) pour fonctionner même si ceux-ci ont planté.
 */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Erreur dans l’application', error, info.componentStack)
  }

  render() {
    const { error } = this.state
    if (!error) return this.props.children
    const e = t.errorBoundary
    return (
      <div role="alert" className="flex min-h-screen items-center justify-center bg-page p-6">
        <div className="card w-full max-w-lg p-7 text-center md:p-9">
          <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-bogey-bg text-[#7a5408]">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 3 2 20h20L12 3Zm0 7v4m0 3v.5" />
            </svg>
          </div>
          <h1 className="text-[1.8rem] leading-tight font-bold">{e.title}</h1>
          <p className="mt-3 text-ink-2">{e.text}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-6 inline-flex min-h-14 items-center justify-center rounded-2xl bg-green px-8 text-lg font-semibold text-white hover:bg-green-dark"
          >
            {e.reload}
          </button>
          <p className="mt-6 text-sm text-ink-2">{e.backupHint}</p>
          <details className="mt-4 text-left text-sm text-ink-2">
            <summary className="cursor-pointer">{e.details}</summary>
            <pre className="mt-2 overflow-auto rounded-lg bg-page p-3 whitespace-pre-wrap">{error.message}</pre>
          </details>
        </div>
      </div>
    )
  }
}
