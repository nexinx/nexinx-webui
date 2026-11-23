import { useIsFetching, useQueryClient } from '@tanstack/react-query'
import { RefreshCwIcon } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { t } from '@/i18n'
import { cn } from '@/lib/utils'

/**
 * Reloads only the data of one list (e.g. queryKey "products") in the background;
 * the page itself, filters and selection stay as they are.
 */
export function RefreshButton({ queryKey, className }: { queryKey: string; className?: string }) {
  const qc = useQueryClient()
  const fetching = useIsFetching({ queryKey: [queryKey] }) > 0

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="outline"
          size="icon"
          className={cn('shrink-0', className)}
          onClick={() => void qc.invalidateQueries({ queryKey: [queryKey] })}
          disabled={fetching}
          aria-label={t('Refresh')}
        >
          <RefreshCwIcon className={cn(fetching && 'animate-spin')} />
        </Button>
      </TooltipTrigger>
      <TooltipContent>{t('Refresh')}</TooltipContent>
    </Tooltip>
  )
}
