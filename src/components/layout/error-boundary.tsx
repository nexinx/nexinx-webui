import { Component, type ErrorInfo, type ReactNode } from 'react'
import { t } from '@/i18n'

interface State {
  error: Error | null
}

/** Last-resort boundary so a render crash shows a recovery screen instead of a blank page. */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Unhandled UI error', error, info.componentStack)
  }

  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="flex min-h-svh flex-col items-center justify-center gap-4 p-6 text-center">
        <h1 className="text-xl font-semibold">{t('Something went wrong')}</h1>
        <p className="max-w-md text-sm text-muted-foreground">
          {t(
            t(
              'An unexpected error occurred. Reloading the page usually fixes it. If it keeps happening, contact your administrator.',
            ),
          )}
        </p>
        <button
          type="button"
          onClick={() => window.location.assign('/dashboard')}
          className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
        >
          {t('Reload')}
        </button>
      </div>
    )
  }
}
