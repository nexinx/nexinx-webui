import { SendIcon } from 'lucide-react'
import { Link } from 'react-router-dom'

import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useJobsSummary } from '@/features/resources'
import { cn } from '@/lib/utils'
import { t } from '@/i18n'

/** Header link to the Updates page with a badge for pending / failed label pushes. */
export function UpdatesIndicator() {
  const { data } = useJobsSummary()
  const failed = data?.failed ?? 0
  const pending = (data?.queued ?? 0) + (data?.sent ?? 0)
  const count = failed || pending
  const text = failed
    ? t('Updates: {n} failed in the last 24 h', { n: failed })
    : pending
      ? t('Updates: {n} in progress', { n: pending })
      : t('Updates')

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Link
          to="/updates"
          className="relative flex size-9 items-center justify-center rounded-md hover:bg-accent"
          aria-label={text}
        >
          <SendIcon className="size-4" />
          {count > 0 && (
            <span
              className={cn(
                'absolute top-0.5 right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] leading-none font-medium tabular-nums ring-2 ring-background',
                failed ? 'bg-destructive text-white' : 'bg-muted-foreground text-background',
              )}
            >
              {count > 99 ? '99+' : count}
            </span>
          )}
        </Link>
      </TooltipTrigger>
      <TooltipContent>{text}</TooltipContent>
    </Tooltip>
  )
}
