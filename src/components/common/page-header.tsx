import type { ReactNode } from 'react'

import { t } from '@/i18n'

export function PageHeader({
  title,
  actions,
}: {
  title: string
  /** Not shown (page subtitles were removed from the design); kept so existing callers still compile. */
  description?: string
  actions?: ReactNode
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <h1 className="text-2xl font-semibold tracking-tight">{t(title)}</h1>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}
