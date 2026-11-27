import { MapPinIcon, MapPinnedIcon, PlusIcon, ServerIcon } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'

import { ConfirmDialog } from '@/components/common/confirm-dialog'
import { DetailsDialog, stopRowClick } from '@/components/common/details-dialog'
import { DataPagination } from '@/components/common/data-pagination'
import { EmptyState } from '@/components/common/empty-state'
import { PageHeader } from '@/components/common/page-header'
import { RowActions } from '@/components/common/row-actions'
import { SearchInput } from '@/components/common/search-input'
import { TableSkeleton } from '@/components/common/table-skeleton'
import { ViewToggle } from '@/components/common/view-toggle'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { areasApi } from '@/features/resources'
import { useAuth } from '@/hooks/use-auth'
import { useListState } from '@/hooks/use-list-state'
import { useViewMode } from '@/hooks/use-view-mode'
import { getErrorMessage } from '@/lib/api'
import { formatDate, formatDateTime } from '@/lib/format'
import { canManage } from '@/lib/permissions'
import type { Area } from '@/lib/types'
import { cn } from '@/lib/utils'

import { AreaFormDialog } from './area-form-dialog'
import { t, tk } from '@/i18n'
import { BulkDeleteBar, SelectAllHead, SelectCell } from '@/components/common/bulk-delete'
import { useSelection, type Selection } from '@/hooks/use-selection'
import { RefreshButton } from '@/components/common/refresh-button'

const PAGE_SIZE = 20
const GRID = 'grid gap-5 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4'

export default function AreasPage() {
  const { user } = useAuth()
  const manage = canManage(user)
  const { page, search, debouncedSearch, setPage, setSearch } = useListState()
  const { data, isLoading, isFetching } = areasApi.useList({ page, page_size: PAGE_SIZE, search: debouncedSearch })
  const del = areasApi.useDelete()
  const [view, setView] = useViewMode('areas')
  const selection = useSelection(data?.items.map((x) => x.id) ?? [])

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Area | null>(null)
  const [deleting, setDeleting] = useState<Area | null>(null)
  const [details, setDetails] = useState<Area | null>(null)

  const openCreate = () => {
    setEditing(null)
    setFormOpen(true)
  }

  const confirmDelete = async () => {
    if (!deleting) return
    try {
      await del.mutateAsync(deleting.id)
      toast.success(t('Area "{name}" deleted', { name: deleting.name }))
      setDeleting(null)
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const colCount = (manage ? 6 : 5) + (manage ? 1 : 0)

  const actionsFor = (area: Area) => (
    <RowActions
      label={area.name}
      onEdit={() => {
        setEditing(area)
        setFormOpen(true)
      }}
      onDelete={() => setDeleting(area)}
    />
  )

  const empty = (
    <EmptyState
      icon={MapPinnedIcon}
      title={debouncedSearch ? t('No matching areas') : t('No areas yet')}
      description={debouncedSearch ? t('Try a different search term.') : t('Create your first area to organise racks.')}
      action={
        manage &&
        !debouncedSearch && (
          <Button onClick={openCreate}>
            <PlusIcon /> {t('New area')}
          </Button>
        )
      }
    />
  )

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('Areas')}
        description={t('Physical zones such as store sections or warehouse aisles.')}
        actions={
          manage && (
            <Button onClick={openCreate}>
              <PlusIcon /> {t('New area')}
            </Button>
          )
        }
      />

      <div className="flex items-center gap-2">
        <SearchInput value={search} onChange={setSearch} placeholder={t('Search name, code, location…')} />
        <RefreshButton queryKey="areas" />
        <ViewToggle value={view} onChange={setView} className="ml-auto" />
      </div>

      {view === 'grid' ? (
        isLoading ? (
          <div className={GRID}>
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-64 rounded-xl" />
            ))}
          </div>
        ) : !data?.items.length ? (
          <Card>{empty}</Card>
        ) : (
          <div className={cn(GRID, isFetching && 'opacity-70 transition-opacity')} aria-busy={isFetching}>
            {data.items.map((area) => (
              <AreaCard
                key={area.id}
                area={area}
                manage={manage}
                selection={selection}
                onOpen={() => setDetails(area)}
                actions={manage ? actionsFor(area) : null}
              />
            ))}
          </div>
        )
      ) : (
        <Card className="overflow-hidden py-0">
          <Table aria-busy={isFetching}>
            <TableHeader>
              <TableRow className="bg-muted/40">
                {manage && <SelectAllHead selection={selection} />}
                <TableHead className="pl-4">{t('Name')}</TableHead>
                <TableHead>{t('Code')}</TableHead>
                <TableHead className="hidden md:table-cell">{t('Location')}</TableHead>
                <TableHead className="text-right">{t('Racks')}</TableHead>
                <TableHead className="hidden lg:table-cell">{t('Updated')}</TableHead>
                {manage && <TableHead className="w-12" />}
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableSkeleton cols={colCount} />
              ) : !data?.items.length ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={colCount}>{empty}</TableCell>
                </TableRow>
              ) : (
                data.items.map((area) => (
                  <TableRow key={area.id} className="cursor-pointer" onClick={() => setDetails(area)}>
                    {manage && <SelectCell selection={selection} id={area.id} label={area.name} />}
                    <TableCell className="pl-4">
                      <div className="font-medium">{area.name}</div>
                      {area.description && (
                        <div className="max-w-xs truncate text-xs text-muted-foreground">{area.description}</div>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="font-mono">
                        {area.code}
                      </Badge>
                    </TableCell>
                    <TableCell className="hidden text-muted-foreground md:table-cell">{area.location ?? '—'}</TableCell>
                    <TableCell className="text-right tabular-nums" {...stopRowClick}>
                      <Link
                        to={`/racks?area=${area.id}`}
                        className="underline-offset-4 hover:underline"
                        aria-label={t('View {rack_count} racks in {name}', {
                          rack_count: area.rack_count,
                          name: area.name,
                        })}
                      >
                        {area.rack_count}
                      </Link>
                    </TableCell>
                    <TableCell className="hidden text-muted-foreground lg:table-cell">
                      {formatDate(area.updated_at)}
                    </TableCell>
                    {manage && <TableCell {...stopRowClick}>{actionsFor(area)}</TableCell>}
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </Card>
      )}

      {data && (
        <DataPagination
          page={data.page}
          pages={data.pages}
          total={data.total}
          pageSize={data.page_size}
          onPageChange={setPage}
          noun="areas"
        />
      )}

      <DetailsDialog
        open={!!details}
        onOpenChange={(o) => !o && setDetails(null)}
        title={details?.name}
        description={details && <span className="font-mono">{details.code}</span>}
        rows={
          details
            ? [
                [t('Location'), details.location],
                details.description && [t('Description'), details.description],
                [
                  t('Racks'),
                  <Link
                    key="racks"
                    to={`/racks?area=${details.id}`}
                    className="text-primary underline-offset-4 hover:underline"
                  >
                    {details.rack_count}
                  </Link>,
                ],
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
      />
      <AreaFormDialog open={formOpen} onOpenChange={setFormOpen} area={editing} />
      {manage && (
        <BulkDeleteBar
          selection={selection}
          path="/areas/bulk-delete"
          noun={tk('areas')}
          pageCount={data?.items.length ?? 0}
          invalidate={['areas', 'racks']}
          description={t('Areas that still have racks are skipped. This cannot be undone.')}
          nameOf={(id) => data?.items.find((x) => x.id === id)?.name}
        />
      )}
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={t('Delete "{name}"?', { name: deleting?.name ?? '' })}
        description={
          deleting?.rack_count
            ? t('This area still has {rack_count} rack(s). Move or delete them first.', {
                rack_count: deleting.rack_count,
              })
            : t('This permanently deletes the area. This cannot be undone.')
        }
        onConfirm={confirmDelete}
        loading={del.isPending}
      />
    </div>
  )
}

/** Area as a card with a small floor plan: one shelf block per rack. */
function AreaCard({
  area,
  manage,
  selection,
  onOpen,
  actions,
}: {
  area: Area
  manage: boolean
  selection: Selection
  onOpen: () => void
  actions: React.ReactNode
}) {
  const selected = selection.isSelected(area.id)
  return (
    <Card
      className={cn(
        'relative cursor-pointer gap-3 py-4 transition-shadow hover:shadow-md',
        selected && 'ring-2 ring-primary',
      )}
      onClick={onOpen}
    >
      <div className="flex items-start gap-3 px-4">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <MapPinnedIcon className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="truncate text-base font-semibold">{area.name}</div>
          <Badge variant="outline" className="mt-1 font-mono">
            {area.code}
          </Badge>
        </div>
        <div className="-mt-1.5 flex items-center gap-1" {...stopRowClick}>
          {actions}
          {manage && (
            <Checkbox
              className="size-5 rounded-full"
              checked={selected}
              onCheckedChange={(v) => selection.toggle(area.id, v === true)}
              aria-label={t('Select {name}', { name: area.name })}
            />
          )}
        </div>
      </div>

      <div className="px-4">
        <FloorPlan racks={area.rack_count} />
      </div>

      <div className="min-w-0 space-y-1 px-4 text-xs text-muted-foreground">
        <div className="flex items-center gap-1.5 truncate">
          <MapPinIcon className="size-3.5 shrink-0" />
          <span className="truncate">{area.location || '—'}</span>
        </div>
        {area.description && <p className="line-clamp-2">{area.description}</p>}
      </div>

      <div className="mt-auto flex items-center justify-between border-t px-4 pt-3" {...stopRowClick}>
        <span className="text-sm tabular-nums">
          <span className="font-semibold">{area.rack_count}</span>{' '}
          <span className="text-muted-foreground">{t('Racks').toLowerCase()}</span>
        </span>
        <Button variant="outline" size="sm" asChild>
          <Link to={`/racks?area=${area.id}`}>
            <ServerIcon /> {t('Show racks')}
          </Link>
        </Button>
      </div>
    </Card>
  )
}

const MAX_BLOCKS = 12

/** A zone outline with a shelf block per rack (many racks are shown shortened). */
function FloorPlan({ racks }: { racks: number }) {
  const shown = Math.min(racks, MAX_BLOCKS)
  return (
    <div
      className="flex h-20 flex-wrap content-center items-center justify-center gap-1.5 rounded-lg border-2 border-dashed border-primary/25 bg-muted/40 p-2"
      role="img"
      aria-label={t('{n} rack(s)', { n: racks })}
    >
      {racks === 0 ? (
        <span className="text-xs text-muted-foreground">{t('No racks yet')}</span>
      ) : (
        <>
          {Array.from({ length: shown }, (_, i) => (
            <span
              key={i}
              className="flex h-6 w-9 flex-col justify-evenly rounded-sm border border-zinc-400/70 bg-card px-0.5 dark:border-zinc-500/60"
            >
              <span className="h-px bg-zinc-400/70 dark:bg-zinc-500/60" />
              <span className="h-px bg-zinc-400/70 dark:bg-zinc-500/60" />
            </span>
          ))}
          {racks > MAX_BLOCKS && <span className="text-xs text-muted-foreground">+{racks - MAX_BLOCKS}</span>}
        </>
      )}
    </div>
  )
}
