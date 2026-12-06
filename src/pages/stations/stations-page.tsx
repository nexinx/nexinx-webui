import { ActivityIcon, PlusIcon, RadioTowerIcon } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { OnlineBadge } from '@/components/common/badges'
import { ConfirmDialog } from '@/components/common/confirm-dialog'
import { DetailsDialog, stopRowClick } from '@/components/common/details-dialog'
import { DataPagination } from '@/components/common/data-pagination'
import { EmptyState } from '@/components/common/empty-state'
import { PageHeader } from '@/components/common/page-header'
import { RowActions } from '@/components/common/row-actions'
import { RefreshButton } from '@/components/common/refresh-button'
import { SearchInput } from '@/components/common/search-input'
import { TableSkeleton } from '@/components/common/table-skeleton'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { stationsApi, useMqttStatus } from '@/features/resources'
import { useAuth } from '@/hooks/use-auth'
import { useListState } from '@/hooks/use-list-state'
import { getErrorMessage } from '@/lib/api'
import { formatDateTime, timeAgo } from '@/lib/format'
import { canManage } from '@/lib/permissions'
import type { Station } from '@/lib/types'
import { cn } from '@/lib/utils'

import { StationFormDialog } from './station-form-dialog'
import { t, tk } from '@/i18n'
import { BulkDeleteBar, SelectAllHead, SelectCell } from '@/components/common/bulk-delete'
import { useSelection } from '@/hooks/use-selection'

const PAGE_SIZE = 20

export default function StationsPage() {
  const { user } = useAuth()
  const manage = canManage(user)
  const { page, search, debouncedSearch, setPage, setSearch } = useListState()
  const { data, isLoading, isFetching } = stationsApi.useList({ page, page_size: PAGE_SIZE, search: debouncedSearch })
  const del = stationsApi.useDelete()
  const selection = useSelection(data?.items.map((x) => x.id) ?? [])

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Station | null>(null)
  const [deleting, setDeleting] = useState<Station | null>(null)
  const [inspecting, setInspecting] = useState<Station | null>(null)

  const confirmDelete = async () => {
    if (!deleting) return
    try {
      await del.mutateAsync(deleting.id)
      toast.success(t('Base station {name} deleted', { name: deleting.name }))
      setDeleting(null)
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const colCount = (manage ? 6 : 5) + (manage ? 1 : 0)

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('Base stations')}
        description={t('Access points that receive label images over MQTT and send them to the displays by radio.')}
        actions={
          manage && (
            <Button
              onClick={() => {
                setEditing(null)
                setFormOpen(true)
              }}
            >
              <PlusIcon /> {t('Add station')}
            </Button>
          )
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <SearchInput value={search} onChange={setSearch} placeholder={t('Search name or station ID…')} />
        <RefreshButton queryKey="stations" />
        <MqttStatusBar />
      </div>

      <Card className="overflow-hidden py-0">
        <Table aria-busy={isFetching}>
          <TableHeader>
            <TableRow className="bg-muted/40">
              {manage && <SelectAllHead selection={selection} />}
              <TableHead className="pl-4">{t('Station')}</TableHead>
              <TableHead className="hidden md:table-cell">{t('Area')}</TableHead>
              <TableHead>{t('Status')}</TableHead>
              <TableHead className="hidden sm:table-cell">{t('Last seen')}</TableHead>
              <TableHead className="text-right">{t('Labels')}</TableHead>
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
                    icon={RadioTowerIcon}
                    title={debouncedSearch ? t('No matching stations') : t('No base stations yet')}
                    description={
                      debouncedSearch
                        ? t('Try a different search.')
                        : t(
                            'Point your eStations at the MQTT broker. They appear here on their first heartbeat, or add one manually.',
                          )
                    }
                  />
                </TableCell>
              </TableRow>
            ) : (
              data.items.map((s) => (
                <TableRow key={s.id} className="cursor-pointer" onClick={() => setInspecting(s)}>
                  {manage && <SelectCell selection={selection} id={s.id} label={s.name} />}
                  <TableCell className="pl-4">
                    <div className="font-medium">{s.name}</div>
                    <div className="font-mono text-xs text-muted-foreground">{s.code}</div>
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    {s.area ? (
                      <Badge variant="outline">{s.area.name}</Badge>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <OnlineBadge online={s.online} enabled={s.is_enabled} />
                  </TableCell>
                  <TableCell className="hidden text-muted-foreground sm:table-cell">
                    {s.last_seen_at ? timeAgo(s.last_seen_at) : t('Never')}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{s.label_count}</TableCell>
                  {manage && (
                    <TableCell {...stopRowClick}>
                      <RowActions
                        label={s.name}
                        onEdit={() => {
                          setEditing(s)
                          setFormOpen(true)
                        }}
                        onDelete={() => setDeleting(s)}
                        extra={[
                          { label: t('Heartbeat details'), icon: ActivityIcon, onSelect: () => setInspecting(s) },
                        ]}
                      />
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
          noun="stations"
        />
      )}

      <StationFormDialog open={formOpen} onOpenChange={setFormOpen} station={editing} />
      {manage && (
        <BulkDeleteBar
          selection={selection}
          path="/stations/bulk-delete"
          noun={tk('base stations')}
          pageCount={data?.items.length ?? 0}
          invalidate={['stations', 'labels']}
          description={t('Labels assigned to them switch to automatic station selection.')}
          nameOf={(id) => data?.items.find((x) => x.id === id)?.name}
        />
      )}
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={t('Delete "{name}"?', { name: deleting?.name ?? '' })}
        description={t(
          'Labels assigned to it ({label_count}) switch to automatic station selection. If the station is still online it will be registered again on its next heartbeat.',
          { label_count: deleting?.label_count ?? 0 },
        )}
        onConfirm={confirmDelete}
        loading={del.isPending}
      />
      <DetailsDialog
        open={!!inspecting}
        onOpenChange={(o) => !o && setInspecting(null)}
        title={inspecting?.name}
        description={inspecting && <span className="font-mono">{inspecting.code}</span>}
        top={inspecting && <OnlineBadge online={inspecting.online} enabled={inspecting.is_enabled} />}
        rows={
          inspecting
            ? [
                [t('Area'), inspecting.area?.name],
                [t('Labels'), inspecting.label_count],
                [t('Last seen'), inspecting.last_seen_at ? formatDateTime(inspecting.last_seen_at) : t('Never')],
                inspecting.notes && [t('Notes'), inspecting.notes],
                [t('Added'), formatDateTime(inspecting.created_at)],
              ]
            : []
        }
        onEdit={
          manage && inspecting
            ? () => {
                setEditing(inspecting)
                setFormOpen(true)
              }
            : undefined
        }
      >
        <div className="space-y-2 text-sm">
          <p className="font-medium">{t('Last heartbeat')}</p>
          <pre className="max-h-64 overflow-auto rounded-md bg-muted p-3 text-xs">
            {JSON.stringify(inspecting?.last_heartbeat ?? {}, null, 2)}
          </pre>
          {inspecting?.last_message && (
            <p>
              {t('Last message ({when}):', { when: formatDateTime(inspecting.last_message_at) })}{' '}
              <code className="break-all">{inspecting.last_message}</code>
            </p>
          )}
        </div>
      </DetailsDialog>
    </div>
  )
}

/** Compact status bar at the right end of the search row: health, last error (hover) and counters. */
function MqttStatusBar() {
  const { data } = useMqttStatus()
  if (!data) return null
  const ok = data.worker_running && data.connected
  return (
    <div
      className={cn(
        'flex min-h-9 w-full flex-wrap items-center gap-x-4 gap-y-1 rounded-full border bg-card px-4 py-1.5 text-sm shadow-xs sm:ml-auto sm:w-auto',
        !ok && 'border-amber-500/50',
      )}
      title={!ok && data.last_error ? data.last_error : undefined}
    >
      <div className="flex items-center gap-2">
        {/* Healthy: a "live" ripple around the dot. */}
        <span className="grid size-3 shrink-0 place-items-center" aria-hidden>
          {ok && (
            <span className="size-3 rounded-full bg-emerald-400 opacity-75 [grid-area:1/1] animate-ping motion-reduce:hidden" />
          )}
          <span
            className={cn(
              'size-2 rounded-full [grid-area:1/1]',
              ok ? 'bg-emerald-500' : 'bg-amber-900 animate-pulse',
            )}
          />
        </span>
        <span className={cn('font-medium', !ok && 'text-amber-700 dark:text-amber-400')}>
          {ok
            ? t('System healthy')
            : data.worker_running
              ? t('System not healthy')
              : t('System is not running')}
        </span>
      </div>
      {data.worker_running && (
        <div className="flex gap-3 text-xs text-muted-foreground">
          <span>
            <strong className="text-foreground tabular-nums">{data.stats.published ?? 0}</strong> sent
          </span>
          <span>
            <strong className="text-foreground tabular-nums">{data.stats.results ?? 0}</strong> results
          </span>
          <span>
            <strong className="text-foreground tabular-nums">{data.stats.heartbeats ?? 0}</strong> heartbeats
          </span>
        </div>
      )}
    </div>
  )
}
