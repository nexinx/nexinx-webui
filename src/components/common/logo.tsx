import { cn } from '@/lib/utils'
import { t } from '@/i18n'

/** Product mark: a stylised ePaper label. */
export function Logo({ className, showText = true }: { className?: string; showText?: boolean }) {
  return (
    <div className={cn('flex items-center gap-2', className)}>
      <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
        <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
          <rect x="3" y="5" width="18" height="14" rx="2" />
          <path d="M7 9h6M7 13h4" strokeLinecap="round" />
          <path d="M15 12.5h2.5v3H15z" fill="currentColor" stroke="none" />
        </svg>
      </div>
      {showText && (
        <div className="grid leading-tight">
          <span className="text-sm font-semibold">{t('Nexinx')}</span>
          <span className="text-xs text-muted-foreground">{t('ePaper Platform')}</span>
        </div>
      )}
    </div>
  )
}
