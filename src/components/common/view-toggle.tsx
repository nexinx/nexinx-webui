import { LayoutGridIcon, ListIcon } from 'lucide-react'
import type { ViewMode } from '@/hooks/use-view-mode'
import { t } from '@/i18n'
import { cn } from '@/lib/utils'

/** Segmented "list | grid" switch. */
export function ViewToggle({
  value,
  onChange,
  className,
}: {
  value: ViewMode
  onChange: (mode: ViewMode) => void
  className?: string
}) {
  const options = [
    { mode: 'list' as const, label: t('List view'), Icon: ListIcon },
    { mode: 'grid' as const, label: t('Grid view'), Icon: LayoutGridIcon },
  ]
  return (
    <div role="radiogroup" aria-label={t('View')} className={cn('flex shrink-0 items-center gap-1', className)}>
      {options.map(({ mode, label, Icon }) => (
        <button
          key={mode}
          type="button"
          role="radio"
          aria-checked={value === mode}
          aria-label={label}
          title={label}
          onClick={() => onChange(mode)}
          className={cn(
            'flex size-10 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-card hover:text-foreground',
            value === mode && 'text-primary hover:text-primary',
          )}
        >
          <Icon className="size-5" />
        </button>
      ))}
    </div>
  )
}
