import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { t } from '@/i18n'

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: LucideIcon
  title: string
  description?: string
  action?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-6 py-14 text-center">
      <div className="flex size-12 items-center justify-center rounded-full bg-muted">
        <Icon className="size-6 text-muted-foreground" />
      </div>
      <div className="space-y-1">
        <p className="font-medium">{t(title)}</p>
        {description && <p className="max-w-sm text-sm text-muted-foreground">{t(description)}</p>}
      </div>
      {action}
    </div>
  )
}
