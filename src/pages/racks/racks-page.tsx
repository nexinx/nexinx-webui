import { LayoutGridIcon, PlusIcon, ServerIcon } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'

import { RackStatusBadge } from '@/components/common/badges'
import { ConfirmDialog } from '@/components/common/confirm-dialog'
import { DetailsDialog, stopRowClick } from '@/components/common/details-dialog'
import { DataPagination } from '@/components/common/data-pagination'
import { EmptyState } from '@/components/common/empty-state'
import { PageHeader } from '@/components/common/page-header'
import { RowActions } from '@/components/common/row-actions'
import { SearchInput } from '@/components/common/search-input'
import { TableSkeleton } from '@/components/common/table-skeleton'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { racksApi, useOptions } from '@/features/resources'
import { useAuth } from '@/hooks/use-auth'
import { useListState } from '@/hooks/use-list-state'
import { getErrorMessage } from '@/lib/api'
import { formatDateTime, formatNumber } from '@/lib/format'
import { STATUS_LABELS } from '@/lib/labels'
import { canManage } from '@/lib/permissions'
import type { Rack, RackStatus } from '@/lib/types'

import { RackFormDialog } from './rack-form-dialog'
import { RackSlotsDialog } from './rack-slots-dialog'
import { t, tk } from '@/i18n'
import { BulkDeleteBar, SelectAllHead, SelectCell } from '@/components/common/bulk-delete'
import { useSelection } from '@/hooks/use-selection'
import { RefreshButton } from '@/components/common/refresh-button'

const PAGE_SIZE = 20
const FILTERS = ['area', 'status'] as const

export default function RacksPage() {
  const { user } = useAuth()
  const manage = canManage(user)
  const { page, search, debouncedSearch, filters, setPage, setSearch, setFilter } = useListState(FILTERS)
  const areas = useOptions('areas')

  const { data, isLoading, isFetching } = racksApi.useList({
    page,
    page_size: PAGE_SIZE,
    search: debouncedSearch,
    area_id: filters.area,
    status: filters.status,
  })
  const del = racksApi.useDelete()
  const selection = useSelection(data?.items.map((x) => x.id) ?? [])

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Rack | null>(null)
  const [deleting, setDeleting] = useState<Rack | null>(null)
  const [viewing, setViewing] = useState<Rack | null>(null)
  const [details, setDetails] = useState<Rack | null>(null)
  const filtered = !!debouncedSearch || filters.area !== 'all' || filters.status !== 'all'

  const openCreate = () => {
    setEditing(null)
    setFormOpen(true)
  }

  const confirmDelete = async () => {
    if (!deleting) return
    try {
      await del.mutateAsync(deleting.id)
      toast.success(t('Rack "{name}" deleted', { name: deleting.name }))
      setDeleting(null)
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const colCount = 7 + (manage ? 1 : 0)

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('Racks')}
        description={t('Shelf units and their ePaper label capacity.')}
        actions={
          manage && (
            <Button onClick={openCreate}>
              <PlusIcon /> {t('New rack')}
            </Button>
          )
        }
      />

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <SearchInput value={search} onChange={setSearch} placeholder={t('Search name or code…')} />
        <Select value={filters.area} onValueChange={(v) => setFilter('area', v)}>
          <SelectTrigger className="w-full sm:w-48" aria-label={t('Filter by area')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('All areas')}</SelectItem>
            {areas.data?.map((a) => (
              <SelectItem key={a.id} value={a.id}>
                {a.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={filters.status} onValueChange={(v) => setFilter('status', v)}>
          <SelectTrigger className="w-full sm:w-40" aria-label={t('Filter by status')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('All statuses')}</SelectItem>
            {(Object.keys(STATUS_LABELS) as RackStatus[]).map((s) => (
              <SelectItem key={s} value={s}>
                {t(STATUS_LABELS[s])}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <RefreshButton queryKey="racks" />
      </div>

      <Card className="overflow-hidden py-0">
        <Table aria-busy={isFetching}>
          <TableHeader>
            <TableRow className="bg-muted/40">
              {manage && <SelectAllHead selection={selection} />}
              <TableHead className="pl-4">{t('Rack')}</TableHead>
              <TableHead>{t('Area')}</TableHead>
              <TableHead className="hidden md:table-cell">{t('Layout')}</TableHead>
              <TableHead className="text-right">{t('Slots')}</TableHead>
              <TableHead className="hidden lg:table-cell">{t('Default template')}</TableHead>
              <TableHead>{t('Status')}</TableHead>
              <TableHead className="w-12" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableSkeleton cols={colCount} />
            ) : !data?.items.length ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={colCount}>
                  <EmptyState
                    icon={ServerIcon}
                    title={filtered ? t('No matching racks') : t('No racks yet')}
                    description={
                      filtered ? t('Try adjusting your filters.') : t('Add a rack to an area to get started.')
                    }
                    action={
                      manage &&
                      !filtered && (
                        <Button onClick={openCreate}>
                          <PlusIcon /> {t('New rack')}
                        </Button>
                      )
                    }
                  />
                </TableCell>
              </TableRow>
            ) : (
              data.items.map((rack) => (
                <TableRow key={rack.id} className="cursor-pointer" onClick={() => setDetails(rack)}>
                  {manage && <SelectCell selection={selection} id={rack.id} label={rack.name} />}
                  <TableCell className="pl-4">
                    <div className="font-medium">{rack.name}</div>
                    <div className="font-mono text-xs text-muted-foreground">{rack.code}</div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">{rack.area.name}</Badge>
                  </TableCell>
                  <TableCell className="hidden text-muted-foreground md:table-cell">
                    {rack.levels} × {rack.slots_per_level}
                  </TableCell>
                  <TableCell className="text-right tabular-nums" {...stopRowClick}>
                    <button
                      type="button"
                      onClick={() => setViewing(rack)}
                      className="underline-offset-4 hover:underline"
                      aria-label={t('View slots of {name}', { name: rack.name })}
                    >
                      {formatNumber(rack.capacity)}
                    </button>
                  </TableCell>
                  <TableCell className="hidden lg:table-cell" {...stopRowClick}>
                    {rack.default_template ? (
                      <Link
                        to={`/templates/${rack.default_template.id}`}
                        className="underline-offset-4 hover:underline"
                      >
                        {rack.default_template.name}
                      </Link>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <RackStatusBadge status={rack.status} />
                  </TableCell>
                  <TableCell {...stopRowClick}>
                    <RowActions
                      label={rack.name}
                      onEdit={
                        manage
                          ? () => {
                              setEditing(rack)
                              setFormOpen(true)
                            }
                          : undefined
                      }
                      onDelete={manage ? () => setDeleting(rack) : undefined}
                      extra={[{ label: t('View slots'), icon: LayoutGridIcon, onSelect: () => setViewing(rack) }]}
                    />
                  </TableCell>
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
          noun="racks"
        />
      )}

      <RackFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        rack={editing}
        defaultAreaId={filters.area !== 'all' ? filters.area : undefined}
      />
      <DetailsDialog
        open={!!details}
        onOpenChange={(o) => !o && setDetails(null)}
        title={details?.name}
        description={details && <span className="font-mono">{details.code}</span>}
        top={details && <RackStatusBadge status={details.status} />}
        rows={
          details
            ? [
                [t('Area'), details.area.name],
                [t('Levels'), details.levels],
                [t('Slots per level'), details.slots_per_level],
                [t('Capacity'), formatNumber(details.capacity)],
                [
                  t('Default template'),
                  details.default_template && (
                    <Link
                      to={`/templates/${details.default_template.id}`}
                      className="underline-offset-4 hover:underline"
                    >
                      {details.default_template.name}
                    </Link>
                  ),
                ],
                details.description && [t('Description'), details.description],
                [t('Created'), formatDateTime(details.created_at)],
                [t('Last updated'), formatDateTime(details.updated_at)],
              ]
            : []
        }
        onEdit={
          manage && details
            ? () => {
                setEditing(details)
                setFormOpen(true)
              }
            : undefined
        }
      >
        <Button
          variant="outline"
          onClick={() => {
            setViewing(details)
            setDetails(null)
          }}
        >
          <LayoutGridIcon /> {t('View slots')}
        </Button>
      </DetailsDialog>
      <RackSlotsDialog rack={viewing} onOpenChange={(o) => !o && setViewing(null)} manage={manage} />
      {manage && (
        <BulkDeleteBar
          selection={selection}
          path="/racks/bulk-delete"
          noun={tk('racks')}
          pageCount={data?.items.length ?? 0}
          invalidate={['racks', 'areas', 'templates', 'labels']}
          description={t('The racks and their slot configuration are deleted. This cannot be undone.')}
          nameOf={(id) => data?.items.find((x) => x.id === id)?.name}
        />
      )}
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={t('Delete "{name}"?', { name: deleting?.name ?? '' })}
        description={t('This permanently deletes the rack and its slot configuration. This cannot be undone.')}
        onConfirm={confirmDelete}
        loading={del.isPending}
      />
    </div>
  )
}
