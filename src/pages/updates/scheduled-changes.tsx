import { CalendarClockIcon, CalendarCogIcon, Loader2Icon, PlayIcon, XIcon } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { ConfirmDialog } from '@/components/common/confirm-dialog'
import { DataPagination } from '@/components/common/data-pagination'
import { EmptyState } from '@/components/common/empty-state'
import { SchedulePicker } from '@/components/common/schedule-picker'
import { TableSkeleton } from '@/components/common/table-skeleton'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useApplyScheduleNow, useCancelSchedule, useReschedule, useSchedules } from '@/features/resources'
import { useAuth } from '@/hooks/use-auth'
import { getErrorMessage } from '@/lib/api'
import { formatDateTime, formatPrice, timeAgo } from '@/lib/format'
import { canManage } from '@/lib/permissions'
import type { ScheduledChange, ScheduleStatus } from '@/lib/types'
import { scheduleToIso, toLocalInput, type ScheduleValue } from '@/lib/schedule'
import { cn } from '@/lib/utils'
import { t, tk } from '@/i18n'

const PAGE_SIZE = 20

const STATUS_LABELS: Record<ScheduleStatus, string> = {
  pending: tk('Waiting'),
  applied: tk('Applied'),
  cancelled: tk('Cancelled'),
  failed: tk('Failed'),
}

const STATUS_STYLES: Record<ScheduleStatus, string> = {
  pending: 'bg-sky-500/10 text-sky-700 dark:text-sky-400',
  applied: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
  cancelled: 'bg-zinc-500/10 text-zinc-500',
  failed: 'bg-red-500/10 text-red-700 dark:text-red-400',
}

const FIELD_LABELS: Record<string, string> = {
  price: tk('Price'),
  old_price: tk('Regular price'),
  name: tk('Name'),
  sku: 'SKU',
  barcode: tk('Barcode'),
  currency: tk('Currency'),
  unit: tk('Unit'),
  unit_price: tk('Unit price'),
  category: tk('Category'),
  origin: tk('Origin'),
  promo: tk('Promo'),
  url: tk('Link'),
  description: tk('Description'),
  extra: tk('Custom fields'),
}

const MONEY = new Set(['price', 'old_price'])

function show(field: string, value: unknown, currency: string): string {
  if (value === null || value === undefined || value === '') return '—'
  if (MONEY.has(field)) return formatPrice(String(value), currency)
  if (typeof value === 'object') return Object.keys(value as object).length ? 'changed' : '—'
  const text = String(value)
  return text.length > 40 ? `${text.slice(0, 40)}…` : text
}

function ChangeList({ change }: { change: ScheduledChange }) {
  const currency = String(change.changes.currency ?? change.product?.currency ?? 'EUR')
  return (
    <ul className="space-y-0.5 text-sm">
      {Object.entries(change.changes).map(([field, value]) => (
        <li key={field} className="flex flex-wrap items-baseline gap-x-1.5">
          <span className="text-muted-foreground">{t(FIELD_LABELS[field] ?? field)}:</span>
          {field in change.previous && (
            <>
              <span className="text-muted-foreground line-through">
                {show(field, change.previous[field], currency)}
              </span>
              <span className="text-muted-foreground">→</span>
            </>
          )}
          <span className="font-medium">{show(field, value, currency)}</span>
        </li>
      ))}
    </ul>
  )
}

export function ScheduledChanges() {
  const { user } = useAuth()
  const manage = canManage(user)
  const [status, setStatus] = useState<ScheduleStatus | 'all'>('pending')
  const [page, setPage] = useState(1)
  const { data, isLoading, isFetching } = useSchedules({
    page,
    page_size: PAGE_SIZE,
    status: status === 'all' ? undefined : status,
  })
  const apply = useApplyScheduleNow()
  const cancel = useCancelSchedule()
  const [cancelling, setCancelling] = useState<ScheduledChange | null>(null)
  const [rescheduling, setRescheduling] = useState<ScheduledChange | null>(null)
  const [applying, setApplying] = useState<string | null>(null)

  const applyNow = async (c: ScheduledChange) => {
    setApplying(c.id)
    try {
      const res = await apply.mutateAsync(c.id)
      toast.success(
        t('Applied to {name}; {labels_queued} label(s) updating', {
          name: c.product?.name ?? t('product'),
          labels_queued: res.labels_queued,
        }),
      )
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setApplying(null)
    }
  }

  const confirmCancel = async () => {
    if (!cancelling) return
    try {
      await cancel.mutateAsync(cancelling.id)
      toast.success(t('Scheduled change cancelled'))
      setCancelling(null)
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const colCount = manage ? 6 : 5

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">
          {t('Product changes waiting for their time. When it comes, the product is updated and its labels are sent.')}
        </p>
        <Select
          value={status}
          onValueChange={(v) => {
            setStatus(v as ScheduleStatus | 'all')
            setPage(1)
          }}
        >
          <SelectTrigger className="w-full sm:w-40" aria-label={t('Filter by status')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {(Object.keys(STATUS_LABELS) as ScheduleStatus[]).map((s) => (
              <SelectItem key={s} value={s}>
                {t(STATUS_LABELS[s])}
              </SelectItem>
            ))}
            <SelectItem value="all">{t('All')}</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Card className="overflow-hidden py-0">
        <Table aria-busy={isFetching}>
          <TableHeader>
            <TableRow className="bg-muted/40">
              <TableHead className="pl-4">{t('Product')}</TableHead>
              <TableHead>{t('Changes')}</TableHead>
              <TableHead>{t('When')}</TableHead>
              <TableHead>{t('Status')}</TableHead>
              <TableHead className="hidden lg:table-cell">{t('By')}</TableHead>
              {manage && <TableHead className="w-32" />}
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableSkeleton cols={colCount} />
            ) : !data?.items.length ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={colCount}>
                  <EmptyState
                    icon={CalendarClockIcon}
                    title={status === 'pending' ? t('Nothing scheduled') : t('No scheduled changes')}
                    description={t('Edit a product and choose “Schedule”, or import a price CSV with a later time.')}
                  />
                </TableCell>
              </TableRow>
            ) : (
              data.items.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="max-w-56 pl-4 align-top">
                    <div className="truncate font-medium">{c.product?.name ?? t('Deleted product')}</div>
                    <div className="font-mono text-xs text-muted-foreground">{c.product?.sku}</div>
                  </TableCell>
                  <TableCell className="align-top">
                    <ChangeList change={c} />
                  </TableCell>
                  <TableCell className="align-top whitespace-nowrap">
                    <div>{formatDateTime(c.run_at)}</div>
                    <div className="text-xs text-muted-foreground">
                      {c.status === 'applied' && c.applied_at ? `${c.labels_queued} label(s) sent` : timeAgo(c.run_at)}
                    </div>
                  </TableCell>
                  <TableCell className="align-top">
                    {c.error ? (
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Badge variant="secondary" className={cn('font-medium', STATUS_STYLES[c.status])}>
                            {t(STATUS_LABELS[c.status])}
                          </Badge>
                        </TooltipTrigger>
                        <TooltipContent className="max-w-xs">{c.error}</TooltipContent>
                      </Tooltip>
                    ) : (
                      <Badge variant="secondary" className={cn('font-medium', STATUS_STYLES[c.status])}>
                        {t(STATUS_LABELS[c.status])}
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="hidden align-top text-muted-foreground lg:table-cell">
                    {c.created_by?.full_name ?? '—'}
                  </TableCell>
                  {manage && (
                    <TableCell className="align-top">
                      {c.status === 'pending' && (
                        <div className="flex justify-end gap-1">
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                onClick={() => void applyNow(c)}
                                disabled={applying === c.id}
                                aria-label={t('Apply now')}
                              >
                                {applying === c.id ? <Loader2Icon className="animate-spin" /> : <PlayIcon />}
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>{t('Apply now')}</TooltipContent>
                          </Tooltip>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                onClick={() => setRescheduling(c)}
                                aria-label={t('Change time')}
                              >
                                <CalendarCogIcon />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>{t('Change time')}</TooltipContent>
                          </Tooltip>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                onClick={() => setCancelling(c)}
                                aria-label={t('Cancel change')}
                              >
                                <XIcon />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>{t('Cancel')}</TooltipContent>
                          </Tooltip>
                        </div>
                      )}
                    </TableCell>
                  )}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </Card>

      {data && (
        <DataPagination
          page={data.page}
          pages={data.pages}
          total={data.total}
          pageSize={data.page_size}
          onPageChange={setPage}
          noun="changes"
        />
      )}

      <ConfirmDialog
        open={!!cancelling}
        onOpenChange={(o) => !o && setCancelling(null)}
        title={t('Cancel this scheduled change?')}
        description={t('{name} keeps its current values and its labels are not changed.', {
          name: cancelling?.product?.name ?? t('The product'),
        })}
        onConfirm={confirmCancel}
        loading={cancel.isPending}
      />
      <RescheduleDialog change={rescheduling} onOpenChange={(o) => !o && setRescheduling(null)} />
    </div>
  )
}

function RescheduleDialog({
  change,
  onOpenChange,
}: {
  change: ScheduledChange | null
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Dialog open={!!change} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        {change && <RescheduleForm key={change.id} change={change} onClose={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  )
}

function RescheduleForm({ change, onClose }: { change: ScheduledChange; onClose: () => void }) {
  const reschedule = useReschedule()
  const [value, setValue] = useState<ScheduleValue>({ mode: 'later', at: toLocalInput(new Date(change.run_at)) })
  const [error, setError] = useState<string | null>(null)

  const submit = async () => {
    let runAt: string | null
    try {
      runAt = scheduleToIso({ ...value, mode: 'later' })
    } catch (err) {
      return setError((err as Error).message)
    }
    try {
      await reschedule.mutateAsync({ id: change.id, runAt: runAt! })
      toast.success(t('Moved to {runAt}', { runAt: formatDateTime(runAt) }))
      onClose()
    } catch (err) {
      setError(getErrorMessage(err))
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>{t('Change time')}</DialogTitle>
        <DialogDescription>{change.product?.name}</DialogDescription>
      </DialogHeader>
      <SchedulePicker
        id="reschedule-at"
        value={value}
        onChange={(v) => setValue({ ...v, mode: 'later' })}
        laterLabel={t('At')}
        nowLabel={t('Now')}
        error={error}
        className="[&_[role=radiogroup]]:hidden"
      />
      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={reschedule.isPending}>
          Cancel
        </Button>
        <Button onClick={submit} disabled={reschedule.isPending}>
          {reschedule.isPending && <Loader2Icon className="animate-spin" />}
          Save
        </Button>
      </DialogFooter>
    </>
  )
}
