import { RotateCwIcon, SendIcon } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'

import { JobStatusBadge } from '@/components/common/badges'
import { DataPagination } from '@/components/common/data-pagination'
import { EmptyState } from '@/components/common/empty-state'
import { PageHeader } from '@/components/common/page-header'
import { SearchInput } from '@/components/common/search-input'
import { TableSkeleton } from '@/components/common/table-skeleton'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useJobs, useJobsSummary, useRetryJob, useSchedulesSummary } from '@/features/resources'
import { useAuth } from '@/hooks/use-auth'
import { useListState } from '@/hooks/use-list-state'
import { getErrorMessage } from '@/lib/api'
import { formatDateTime, formatNumber } from '@/lib/format'
import { JOB_REASON_LABELS, JOB_STATUS_LABELS } from '@/lib/labels'
import { canManage } from '@/lib/permissions'
import type { JobStatus } from '@/lib/types'

import { ScheduledChanges } from './scheduled-changes'
import { t } from '@/i18n'
import { RefreshButton } from '@/components/common/refresh-button'

const PAGE_SIZE = 25
const FILTERS = ['status'] as const

export default function UpdatesPage() {
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') === 'scheduled' ? 'scheduled' : 'sent'
  const scheduled = useSchedulesSummary()
  const pending = scheduled.data?.pending ?? 0

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('Label updates')}
        description={t(
          t('Images sent to labels over MQTT, and product changes scheduled for later. Refreshes automatically.'),
        )}
      />
      <Tabs
        value={tab}
        onValueChange={(v) => setParams(v === 'scheduled' ? { tab: v } : {}, { replace: true })}
        className="gap-6"
      >
        <TabsList>
          <TabsTrigger value="sent">{t('Sent to labels')}</TabsTrigger>
          <TabsTrigger value="scheduled">
            Scheduled
            {pending > 0 && (
              <span className="ml-1 rounded-full bg-primary px-1.5 text-[11px] leading-4 font-medium text-primary-foreground tabular-nums">
                {pending}
              </span>
            )}
          </TabsTrigger>
        </TabsList>
        <TabsContent value="sent">
          <SentUpdates />
        </TabsContent>
        <TabsContent value="scheduled">
          <ScheduledChanges />
        </TabsContent>
      </Tabs>
    </div>
  )
}

function SentUpdates() {
  const { user } = useAuth()
  const manage = canManage(user)
  const { page, search, debouncedSearch, filters, setPage, setSearch, setFilter } = useListState(FILTERS)
  const { data, isLoading, isFetching } = useJobs({
    page,
    page_size: PAGE_SIZE,
    search: debouncedSearch,
    status: filters.status,
  })
  const summary = useJobsSummary()
  const retry = useRetryJob()

  const doRetry = async (id: string) => {
    try {
      await retry.mutateAsync(id)
      toast.success(t('Update queued again'))
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const colCount = manage ? 7 : 6

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {(['queued', 'sent', 'success', 'failed', 'cancelled'] as JobStatus[]).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setFilter('status', filters.status === s ? 'all' : s)}
            className="text-left"
          >
            <Card className={filters.status === s ? 'ring-2 ring-primary' : undefined}>
              <CardContent>
                <p className="text-xs text-muted-foreground">{t(JOB_STATUS_LABELS[s])} · 24h</p>
                <p className="text-2xl font-semibold tabular-nums">{formatNumber(summary.data?.[s] ?? 0)}</p>
              </CardContent>
            </Card>
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <SearchInput value={search} onChange={setSearch} placeholder={t('Search tag ID…')} />
        <Select value={filters.status} onValueChange={(v) => setFilter('status', v)}>
          <SelectTrigger className="w-full sm:w-40" aria-label={t('Filter by status')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('All statuses')}</SelectItem>
            {(Object.keys(JOB_STATUS_LABELS) as JobStatus[]).map((s) => (
              <SelectItem key={s} value={s}>
                {t(JOB_STATUS_LABELS[s])}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <RefreshButton queryKey="jobs" />
      </div>

      <Card className="overflow-hidden py-0">
        <Table aria-busy={isFetching}>
          <TableHeader>
            <TableRow className="bg-muted/40">
              <TableHead className="pl-4">{t('Label')}</TableHead>
              <TableHead>{t('Reason')}</TableHead>
              <TableHead className="hidden md:table-cell">{t('Station')}</TableHead>
              <TableHead>{t('Status')}</TableHead>
              <TableHead className="hidden lg:table-cell">{t('Details')}</TableHead>
              <TableHead className="hidden sm:table-cell">{t('Requested')}</TableHead>
              {manage && <TableHead className="w-12" />}
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableSkeleton cols={colCount} />
            ) : !data?.items.length ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={colCount}>
                  <EmptyState
                    icon={SendIcon}
                    title={t('No updates')}
                    description={t('Updates appear when labels are assigned, products change or you resend a label.')}
                  />
                </TableCell>
              </TableRow>
            ) : (
              data.items.map((j) => (
                <TableRow key={j.id}>
                  <TableCell className="pl-4 font-mono">
                    {j.label_id ? (
                      <Link to={`/labels?label=${j.label_id}`} className="underline-offset-4 hover:underline">
                        {j.tag_id}
                      </Link>
                    ) : (
                      <span className="text-muted-foreground">{j.tag_id}</span>
                    )}
                  </TableCell>
                  <TableCell>{t(JOB_REASON_LABELS[j.reason]) ?? j.reason}</TableCell>
                  <TableCell className="hidden font-mono text-xs text-muted-foreground md:table-cell">
                    {j.station_code ?? '—'}
                  </TableCell>
                  <TableCell>
                    <JobStatusBadge status={j.status} />
                  </TableCell>
                  <TableCell className="hidden max-w-xs text-xs text-muted-foreground lg:table-cell">
                    {j.error ? (
                      <span className={j.status === 'failed' ? 'text-destructive' : undefined}>{j.error}</span>
                    ) : (
                      <>
                        {j.attempts > 0 && `${j.attempts} attempt(s)`}
                        {j.image_bytes && ` · ${formatNumber(Math.round(j.image_bytes / 102.4) / 10)} KB`}
                        {j.token !== null && ` · token ${j.token}`}
                      </>
                    )}
                  </TableCell>
                  <TableCell className="hidden text-muted-foreground sm:table-cell">
                    {formatDateTime(j.created_at)}
                  </TableCell>
                  {manage && (
                    <TableCell>
                      {(j.status === 'failed' || j.status === 'cancelled') && j.label_id && (
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => doRetry(j.id)}
                          aria-label={t('Retry {tag}', { tag: j.tag_id })}
                          title={t('Send again')}
                        >
                          <RotateCwIcon />
                        </Button>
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
          noun="updates"
        />
      )}
    </div>
  )
}
