import { CalendarClockIcon, ZapIcon } from 'lucide-react'
import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { SCHEDULE_PRESETS, toLocalInput, type ScheduleValue } from '@/lib/schedule'
import { cn } from '@/lib/utils'
import { t } from '@/i18n'

/** "Apply now" or "Apply later at …" control for changes that update labels. */
export function SchedulePicker({
  id,
  value,
  onChange,
  nowLabel = t('Now'),
  laterLabel = t('Later'),
  error,
  className,
}: {
  id: string
  value: ScheduleValue
  onChange: (value: ScheduleValue) => void
  nowLabel?: string
  laterLabel?: string
  error?: string | null
  className?: string
}) {
  const [now] = useState(Date.now) // captured once when the picker opens
  const presets = SCHEDULE_PRESETS.filter((p) => p.get().getTime() > now + 60_000)
  return (
    <div className={cn('grid gap-2', className)}>
      <div role="radiogroup" aria-label={t('When')} className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
        {(
          [
            ['now', nowLabel, ZapIcon],
            ['later', laterLabel, CalendarClockIcon],
          ] as const
        ).map(([mode, text, Icon]) => (
          <button
            key={mode}
            type="button"
            role="radio"
            aria-checked={value.mode === mode}
            onClick={() => onChange({ ...value, mode })}
            className={cn(
              'flex h-9 items-center justify-center gap-2 rounded-md text-sm font-medium text-muted-foreground transition-colors',
              value.mode === mode && 'bg-background text-foreground shadow-sm',
            )}
          >
            <Icon className="size-4" />
            {t(text)}
          </button>
        ))}
      </div>
      {value.mode === 'later' && (
        <div className="grid gap-2">
          <Input
            id={id}
            type="datetime-local"
            value={value.at}
            min={toLocalInput(new Date(now))}
            onChange={(e) => onChange({ ...value, at: e.target.value })}
            aria-invalid={!!error}
          />
          <div className="flex flex-wrap gap-1.5">
            {presets.map((p) => {
              const v = toLocalInput(p.get())
              return (
                <Button
                  key={p.label}
                  type="button"
                  size="sm"
                  variant={value.at === v ? 'secondary' : 'outline'}
                  onClick={() => onChange({ mode: 'later', at: v })}
                >
                  {t(p.label)}
                </Button>
              )
            })}
          </div>
        </div>
      )}
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}
