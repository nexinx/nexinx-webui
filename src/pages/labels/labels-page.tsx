import {
  ChevronDownIcon,
  DownloadIcon,
  EyeIcon,
  FileSpreadsheetIcon,
  PackageIcon,
  PlusIcon,
  RotateCwIcon,
  ScanLineIcon,
  SendIcon,
  TabletIcon,
  UnlinkIcon,
  UploadIcon,
} from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'

import { LabelStatusBadge } from '@/components/common/badges'
import { ConfirmDialog } from '@/components/common/confirm-dialog'
import { DataPagination } from '@/components/common/data-pagination'
import { EmptyState } from '@/components/common/empty-state'
import { PageHeader } from '@/components/common/page-header'
import { RowActions } from '@/components/common/row-actions'
import { SearchInput } from '@/components/common/search-input'
import { TableSkeleton } from '@/components/common/table-skeleton'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import {
  downloadFile,
  labelsApi,
  usePushLabel,
  useRetryFailed,
  useStationOptions,
  useUnbindLabel,
} from '@/features/resources'
import { useAuth } from '@/hooks/use-auth'
import { useListState } from '@/hooks/use-list-state'
import { getErrorMessage } from '@/lib/api'
import { formatLocation, formatPrice, timeAgo } from '@/lib/format'
import { LABEL_SIZES, LABEL_STATUS_LABELS } from '@/lib/labels'
import { canManage } from '@/lib/permissions'
import { setNavDirection } from '@/lib/transition'
import type { Label, LabelStatus } from '@/lib/types'

import { EpaperDevice } from './epaper-device'
import { LabelBindDialog } from './label-bind-dialog'
import { LabelDetailsSheet } from './label-details-sheet'
import { LabelImportDialog } from './label-import-dialog'
import { LabelEditDialog, LabelRegisterDialog } from './label-register-dialog'
import { t, tk } from '@/i18n'
import { BulkDeleteBar, SelectAllHead, SelectCell } from '@/components/common/bulk-delete'
import { useSelection } from '@/hooks/use-selection'
import { RefreshButton } from '@/components/common/refresh-button'
import { Barcode } from '@/components/common/barcode'
import { BatteryLevel } from '@/components/common/battery'
import { ViewToggle } from '@/components/common/view-toggle'
import { Checkbox } from '@/components/ui/checkbox'
import { Skeleton } from '@/components/ui/skeleton'
import { useViewMode } from '@/hooks/use-view-mode'
import { cn } from '@/lib/utils'

const PAGE_SIZE = 20
const FILTERS = ['status', 'station', 'size', 'bound'] as const
const GRID = 'grid gap-[30px] sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5'

export default function LabelsPage() {
  const { user } = useAuth()
  const manage = canManage(user)
  const { page, search, debouncedSearch, filters, setPage, setSearch, setFilter } = useListState(FILTERS)
  const [params, setParams] = useSearchParams()
  const stations = useStationOptions()
  const [view, setView] = useViewMode('labels')

  const { data, isLoading, isFetching } = labelsApi.useList({
    page,
    page_size: PAGE_SIZE,
    search: debouncedSearch,
    // "Low battery" lives in the status filter but is its own API filter.
    status: filters.status === 'low_battery' ? undefined : filters.status,
    low_battery: filters.status === 'low_battery' ? true : undefined,
    station_id: filters.station,
    size: filters.size,
    bound: filters.bound === 'all' ? undefined : filters.bound,
  })
  const del = labelsApi.useDelete()
  const selection = useSelection(data?.items.map((x) => x.id) ?? [])
  const push = usePushLabel()
  const unbind = useUnbindLabel()
  const retryFailed = useRetryFailed()

  const [registerOpen, setRegisterOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [binding, setBinding] = useState<Label | null>(null)
  const [editing, setEditing] = useState<Label | null>(null)
  const [deleting, setDeleting] = useState<Label | null>(null)
  const detailsId = params.get('label')
  const openDetails = (id: string | null) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (id) next.set('label', id)
        else next.delete('label')
        return next
      },
      { replace: true },
    )

  const filtered = !!debouncedSearch || FILTERS.some((f) => filters[f] !== 'all')

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    try {
      await fn()
      toast.success(ok)
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const confirmDelete = async () => {
    if (!deleting) return
    try {
      await del.mutateAsync(deleting.id)
      toast.success(t('Label {tag_id} removed', { tag_id: deleting.tag_id }))
      setDeleting(null)
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const colCount = (manage ? 7 : 6) + (manage ? 1 : 0)

  const actionsFor = (label: Label) => (
    <RowActions
      label={label.tag_id}
      onEdit={() => setEditing(label)}
      onDelete={() => setDeleting(label)}
      extra={[
        { label: t('Details'), icon: EyeIcon, onSelect: () => openDetails(label.id) },
        {
          label: label.product ? t('Change product') : t('Assign product'),
          icon: PackageIcon,
          onSelect: () => setBinding(label),
        },
        {
          label: t('Send again'),
          icon: SendIcon,
          onSelect: () => run(() => push.mutateAsync(label.id), t('Update queued')),
        },
        ...(label.product
          ? [
              {
                label: t('Unassign'),
                icon: UnlinkIcon,
                onSelect: () => run(() => unbind.mutateAsync({ id: label.id }), `${label.tag_id} unassigned`),
              },
            ]
          : []),
      ]}
    />
  )

  const empty = (
    <EmptyState
      icon={TabletIcon}
      title={filtered ? t('No matching labels') : t('No labels yet')}
      description={
        filtered
          ? t('Try adjusting your filters.')
          : t('Register labels by scanning the barcode on their back, then assign products.')
      }
      action={
        manage &&
        !filtered && (
          <Button asChild>
            <Link to="/scan" viewTransition onClick={() => setNavDirection('forward')}>
              <ScanLineIcon /> {t('Scan & assign')}
            </Link>
          </Button>
        )
      }
    />
  )

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('Labels')}
        description={t('ePaper displays, what they show and whether they are up to date.')}
        actions={
          manage && (
            <>
              <Button
                variant="outline"
                onClick={() =>
                  run(async () => {
                    const r = await retryFailed.mutateAsync()
                    if (!r.queued) throw new Error(t('No failed labels'))
                  }, t('Failed labels queued again'))
                }
                disabled={retryFailed.isPending}
              >
                <RotateCwIcon /> {t('Retry failed')}
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline">
                    <FileSpreadsheetIcon /> CSV <ChevronDownIcon />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onSelect={() => setImportOpen(true)}>
                    <UploadIcon /> {t('Import labels…')}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onSelect={() => run(() => downloadFile('/labels/export.csv', 'labels.csv'), t('Labels exported'))}
                  >
                    <DownloadIcon /> {t('Export labels')}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              <Button variant="outline" onClick={() => setRegisterOpen(true)}>
                <PlusIcon /> {t('Register')}
              </Button>
              <Button asChild>
                <Link to="/scan" viewTransition onClick={() => setNavDirection('forward')}>
                  <ScanLineIcon /> {t('Scan & assign')}
                </Link>
              </Button>
            </>
          )
        }
      />

      <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
        <SearchInput value={search} onChange={setSearch} placeholder={t('Search tag ID, product, SKU…')} />
        <div className="grid grid-cols-2 gap-2 sm:flex">
          <Select value={filters.status} onValueChange={(v) => setFilter('status', v)}>
            <SelectTrigger className="w-full sm:w-36" aria-label={t('Filter by status')}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('All statuses')}</SelectItem>
              {(Object.keys(LABEL_STATUS_LABELS) as LabelStatus[]).map((s) => (
                <SelectItem key={s} value={s}>
                  {t(LABEL_STATUS_LABELS[s])}
                </SelectItem>
              ))}
              <SelectItem value="low_battery">{t('Low battery')}</SelectItem>
            </SelectContent>
          </Select>
          <Select value={filters.bound} onValueChange={(v) => setFilter('bound', v)}>
            <SelectTrigger className="w-full sm:w-36" aria-label={t('Filter by assignment')}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('Assigned or not')}</SelectItem>
              <SelectItem value="true">{t('With product')}</SelectItem>
              <SelectItem value="false">{t('Without product')}</SelectItem>
            </SelectContent>
          </Select>
          <Select value={filters.size} onValueChange={(v) => setFilter('size', v)}>
            <SelectTrigger className="w-full sm:w-28" aria-label={t('Filter by size')}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('All sizes')}</SelectItem>
              {LABEL_SIZES.map((s) => (
                <SelectItem key={s} value={s}>
                  {s}"
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={filters.station} onValueChange={(v) => setFilter('station', v)}>
            <SelectTrigger className="w-full sm:w-44" aria-label={t('Filter by base station')}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('All stations')}</SelectItem>
              {stations.data?.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <RefreshButton queryKey="labels" />
        <ViewToggle value={view} onChange={setView} className="lg:ml-auto" />
      </div>

      {view === 'grid' ? (
        isLoading ? (
          <div className={GRID}>
            {Array.from({ length: 8 }, (_, i) => (
              <Skeleton key={i} className="h-72 rounded-xl" />
            ))}
          </div>
        ) : !data?.items.length ? (
          <Card>{empty}</Card>
        ) : (
          <div className={cn(GRID, isFetching && 'opacity-70 transition-opacity')} aria-busy={isFetching}>
            {data.items.map((label) => (
              <LabelCard
                key={label.id}
                label={label}
                manage={manage}
                selected={selection.isSelected(label.id)}
                onSelect={(v) => selection.toggle(label.id, v)}
                onOpen={() => openDetails(label.id)}
                actions={actionsFor(label)}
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
                <TableHead className="pl-4">{t('Label')}</TableHead>
                <TableHead>{t('Product')}</TableHead>
                <TableHead className="hidden md:table-cell">{t('Location')}</TableHead>
                <TableHead className="hidden xl:table-cell">{t('Station')}</TableHead>
                <TableHead>{t('Status')}</TableHead>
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
                data.items.map((label) => (
                  <TableRow key={label.id} className="cursor-pointer" onClick={() => openDetails(label.id)}>
                    {manage && <SelectCell selection={selection} id={label.id} label={label.tag_id} />}
                    <TableCell className="pl-4">
                      <Barcode value={label.tag_id} className="w-44" svgClassName="h-8" />
                      <div className="mt-1 w-44 text-center text-xs text-muted-foreground">
                        {label.size}" · {label.color_mode.toUpperCase()}
                      </div>
                    </TableCell>
                    <TableCell className="max-w-56">
                      {label.product ? (
                        <>
                          <div className="truncate">{label.product.name}</div>
                          <div className="text-xs text-muted-foreground tabular-nums">
                            {formatPrice(label.product.price, label.product.currency)} · {label.product.sku}
                          </div>
                        </>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="hidden text-muted-foreground md:table-cell">
                      {formatLocation(label)}
                    </TableCell>
                    <TableCell className="hidden text-muted-foreground xl:table-cell">
                      {label.station?.name ?? t('Auto')}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <StatusBadge label={label} />
                        <BatteryLevel volts={label.battery_voltage} showText={false} />
                      </div>
                    </TableCell>
                    <TableCell className="hidden text-muted-foreground lg:table-cell">
                      {timeAgo(label.updated_at)}
                    </TableCell>
                    {manage && <TableCell onClick={(e) => e.stopPropagation()}>{actionsFor(label)}</TableCell>}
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
          noun="labels"
        />
      )}

      <LabelImportDialog open={importOpen} onOpenChange={setImportOpen} />
      <LabelRegisterDialog open={registerOpen} onOpenChange={setRegisterOpen} />
      <LabelBindDialog open={!!binding} onOpenChange={(o) => !o && setBinding(null)} label={binding} />
      <LabelEditDialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)} label={editing} />
      <LabelDetailsSheet
        labelId={detailsId}
        onOpenChange={(o) => !o && openDetails(null)}
        manage={manage}
        onAssign={setBinding}
        onEdit={setEditing}
      />
      {manage && (
        <BulkDeleteBar
          selection={selection}
          path="/labels/bulk-delete"
          noun={tk('labels')}
          pageCount={data?.items.length ?? 0}
          invalidate={['labels', 'products', 'jobs', 'rack-slots', 'stations']}
          description={t('The labels are removed from the system. Their update history is kept.')}
          nameOf={(id) => data?.items.find((x) => x.id === id)?.tag_id}
        />
      )}
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={t('Remove label {tag_id}?', { tag_id: deleting?.tag_id })}
        description={t(
          t(
            'The label is removed from the system. Its update history is kept. To swap a broken label for a new one, use Scan → Replace instead.',
          ),
        )}
        confirmLabel={t('Remove')}
        onConfirm={confirmDelete}
        loading={del.isPending}
      />
    </div>
  )
}

function StatusBadge({ label }: { label: Label }) {
  if (!label.last_error) return <LabelStatusBadge status={label.status} />
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span>
          <LabelStatusBadge status={label.status} />
        </span>
      </TooltipTrigger>
      <TooltipContent className="max-w-xs">{label.last_error}</TooltipContent>
    </Tooltip>
  )
}

function LabelCard({
  label,
  manage,
  selected,
  onSelect,
  onOpen,
  actions,
}: {
  label: Label
  manage: boolean
  selected: boolean
  onSelect: (selected: boolean) => void
  onOpen: () => void
  actions: ReactNode
}) {
  const p = label.product
  return (
    <Card className={cn('relative gap-2.5 py-3 transition-shadow hover:shadow-md', selected && 'ring-2 ring-primary')}>
      <div className="flex items-start gap-2 px-4">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
          <StatusBadge label={label} />
          <span className="text-xs text-muted-foreground">
            {label.size}" · {label.color_mode.toUpperCase()}
          </span>
        </div>
        {manage && (
          <div className="-mt-1.5 flex items-center gap-1">
            {actions}
            <Checkbox
              className="size-5 rounded-full"
              checked={selected}
              onCheckedChange={(v) => onSelect(v === true)}
              aria-label={t('Select {name}', { name: label.tag_id })}
            />
          </div>
        )}
      </div>

      <button
        type="button"
        className="group/device flex h-36 cursor-pointer items-center justify-center bg-muted/40 px-6 dark:bg-muted/20"
        onClick={onOpen}
        title={t('Details')}
        aria-label={t('Open {name}', { name: label.tag_id })}
      >
        <EpaperDevice
          label={label}
          className="transition-transform duration-200 group-hover/device:-translate-y-0.5 group-hover/device:scale-[1.02]"
        />
      </button>

      <button
        type="button"
        className="group/title min-w-0 cursor-pointer px-4 text-left"
        onClick={onOpen}
        title={t('Details')}
      >
        <div
          className={cn(
            'truncate text-base leading-6 font-semibold transition-colors group-hover/title:text-primary',
            !p && 'text-muted-foreground',
          )}
        >
          {p ? p.name : t('Not assigned')}
        </div>
        <div className="truncate text-xs text-muted-foreground tabular-nums">
          {p && (
            <>
              <span className="font-mono">{p.sku}</span> · {formatPrice(p.price, p.currency)} ·{' '}
            </>
          )}
          {formatLocation(label)} · {label.station?.name ?? t('Auto')} · {timeAgo(label.updated_at)}
          <BatteryLevel volts={label.battery_voltage} className="ml-1.5 align-middle" />
        </div>
      </button>

      <div className="mt-auto border-t px-4 pt-2.5">
        <Barcode value={label.tag_id} svgClassName="h-9" />
      </div>
    </Card>
  )
}
