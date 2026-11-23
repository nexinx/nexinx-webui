import { PlusIcon } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useRackSlots } from '@/features/resources'
import { formatPrice } from '@/lib/format'
import { LABEL_STATUS_LABELS } from '@/lib/labels'
import type { LabelStatus, Rack } from '@/lib/types'
import { cn } from '@/lib/utils'
import { LabelPickerDialog } from './label-picker-dialog'
import { t } from '@/i18n'

const CELL_STYLE: Record<LabelStatus, string> = {
  unbound: 'border-zinc-400/60 bg-zinc-500/10',
  pending: 'border-sky-500/60 bg-sky-500/10',
  synced: 'border-emerald-500/60 bg-emerald-500/10',
  failed: 'border-red-500/60 bg-red-500/10',
}

/** Visual rack: one cell per slot, showing which label/product sits there. */
export function RackSlotsDialog({
  rack,
  onOpenChange,
  manage,
}: {
  rack: Rack | null
  onOpenChange: (open: boolean) => void
  manage: boolean
}) {
  const { data, isLoading } = useRackSlots(rack?.id)
  const navigate = useNavigate()
  const [target, setTarget] = useState<{ level: number; slot: number } | null>(null)

  const filled = data?.cells.filter((c) => c.label).length ?? 0

  return (
    <Dialog open={!!rack} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-5xl">
        <DialogHeader>
          <DialogTitle>
            {rack?.name} <span className="font-mono text-muted-foreground">({rack?.code})</span>
          </DialogTitle>
          <DialogDescription>
            {t('{filled} of {capacity} slots have a label. Level 1 is the top shelf.', {
              filled,
              capacity: rack?.capacity ?? 0,
            })}
            {manage && ` ${t('Click an empty slot to place a label there.')}`}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
          {(Object.keys(CELL_STYLE) as LabelStatus[]).map((s) => (
            <span key={s} className="flex items-center gap-1.5">
              <span className={cn('size-3 rounded-sm border', CELL_STYLE[s])} /> {t(LABEL_STATUS_LABELS[s])}
            </span>
          ))}
        </div>

        {isLoading || !data ? (
          <Skeleton className="h-64 w-full" />
        ) : (
          <div className="space-y-2 overflow-x-auto pb-2">
            {Array.from({ length: data.levels }, (_, i) => i + 1).map((level) => (
              <div key={level} className="flex items-stretch gap-1.5">
                <div className="flex w-10 shrink-0 items-center justify-center rounded bg-muted text-xs font-medium">
                  L{level}
                </div>
                {data.cells
                  .filter((c) => c.level === level)
                  .map((c) => {
                    const lb = c.label
                    if (!lb) {
                      return (
                        <button
                          key={c.slot}
                          type="button"
                          disabled={!manage}
                          onClick={() => setTarget({ level, slot: c.slot })}
                          className="flex h-16 w-24 shrink-0 flex-col items-center justify-center rounded border border-dashed text-xs text-muted-foreground transition-colors enabled:hover:bg-muted"
                          aria-label={t('Empty slot level {level} slot {slot}', { level, slot: c.slot })}
                        >
                          {manage && <PlusIcon className="size-4" />}
                          <span>S{c.slot}</span>
                        </button>
                      )
                    }
                    return (
                      <Tooltip key={c.slot}>
                        <TooltipTrigger asChild>
                          <button
                            type="button"
                            onClick={() => navigate(`/labels?label=${lb.id}`)}
                            className={cn(
                              'flex h-16 w-24 shrink-0 flex-col justify-between rounded border p-1.5 text-left text-[11px] leading-tight',
                              CELL_STYLE[lb.status],
                            )}
                          >
                            <span className="line-clamp-2 font-medium">{lb.product?.name ?? t('No product')}</span>
                            <span className="flex items-center justify-between text-muted-foreground">
                              <span>S{c.slot}</span>
                              {lb.product && (
                                <span className="tabular-nums">
                                  {formatPrice(lb.product.price, lb.product.currency)}
                                </span>
                              )}
                            </span>
                          </button>
                        </TooltipTrigger>
                        <TooltipContent>
                          <span className="font-mono">{lb.tag_id}</span> · {t(LABEL_STATUS_LABELS[lb.status])}
                        </TooltipContent>
                      </Tooltip>
                    )
                  })}
              </div>
            ))}
          </div>
        )}

        {!!data?.unplaced.length && (
          <div className="text-sm">
            <p className="mb-1 font-medium">{t('On this rack without a slot')}</p>
            <div className="flex flex-wrap gap-1.5">
              {data.unplaced.map((lb) => (
                <Badge
                  key={lb.id}
                  variant="outline"
                  className="cursor-pointer font-mono"
                  onClick={() => navigate(`/labels?label=${lb.id}`)}
                >
                  {lb.tag_id}
                </Badge>
              ))}
            </div>
          </div>
        )}

        {rack && (
          <LabelPickerDialog
            open={!!target}
            onOpenChange={(o) => !o && setTarget(null)}
            rack={rack}
            level={target?.level ?? 1}
            slot={target?.slot ?? 1}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}
