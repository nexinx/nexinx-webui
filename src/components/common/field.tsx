import type { ReactNode } from 'react'

import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'
import { t } from '@/i18n'

/** Label + control + hint/error, wired for accessibility. */
export function Field({
  label,
  htmlFor,
  error,
  hint,
  className,
  children,
  labelAction,
}: {
  label: string
  htmlFor: string
  error?: string
  hint?: string
  className?: string
  children: ReactNode
  labelAction?: ReactNode
}) {
  return (
    // content-start: when a neighbour in the same row is taller (e.g. it has a hint), keep label and
    // control at the top instead of spreading the extra height between them.
    <div className={cn('grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-1.5', className)}>
      <div className="flex items-center justify-between">
        <Label htmlFor={htmlFor}>{t(label)}</Label>
        {labelAction}
      </div>
      {children}
      {error ? (
        <p id={`${htmlFor}-error`} role="alert" className="text-xs text-destructive">
          {t(error)}
        </p>
      ) : hint ? (
        <p className="text-xs text-muted-foreground">{t(hint)}</p>
      ) : null}
    </div>
  )
}
