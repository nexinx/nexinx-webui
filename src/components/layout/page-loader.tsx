import { Loader2Icon } from 'lucide-react'
import { t } from '@/i18n'

export function PageLoader({ fullScreen = false }: { fullScreen?: boolean }) {
  return (
    <div
      className={
        fullScreen ? 'flex min-h-svh items-center justify-center' : 'flex min-h-64 items-center justify-center'
      }
      role="status"
      aria-live="polite"
    >
      <Loader2Icon className="size-6 animate-spin text-muted-foreground" />
      <span className="sr-only">{t('Loading…')}</span>
    </div>
  )
}
