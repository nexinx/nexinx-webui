import { CalendarClockIcon, DownloadIcon, ListIcon, PackageIcon, PlusIcon, TabletIcon, UploadIcon } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'

import { Barcode } from '@/components/common/barcode'
import { ProductImage } from '@/components/common/product-images-field'
import { BulkDeleteBar, SelectAllHead, SelectCell } from '@/components/common/bulk-delete'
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { downloadFile, productsApi, useProductCategories } from '@/features/resources'
import { useAuth } from '@/hooks/use-auth'
import { useListState } from '@/hooks/use-list-state'
import { useSelection, type Selection } from '@/hooks/use-selection'
import { useViewMode } from '@/hooks/use-view-mode'
import { t, tk } from '@/i18n'
import { getErrorMessage } from '@/lib/api'
import { formatDateTime, formatPrice } from '@/lib/format'
import { canManage } from '@/lib/permissions'
import type { Product } from '@/lib/types'
import { cn } from '@/lib/utils'

import { ProductFormDialog } from './product-form-dialog'
import { ProductImportDialog } from './product-import-dialog'
import { ProductLabelsDialog } from './product-labels-dialog'
import { RefreshButton } from '@/components/common/refresh-button'

const PAGE_SIZE = 20
const FILTERS = ['category', 'bound'] as const

/** Actions shared by the list and grid views. */
interface ProductActions {
  manage: boolean
  selection: Selection
  onEdit: (p: Product) => void
  onDelete: (p: Product) => void
  onLabels: (p: Product) => void
  onShowLabels: (p: Product) => void
  onScheduled: () => void
  onDetails: (p: Product) => void
}

export default function ProductsPage() {
  const { user } = useAuth()
  const manage = canManage(user)
  const { page, search, debouncedSearch, filters, setPage, setSearch, setFilter } = useListState(FILTERS)
  const categories = useProductCategories()
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const [view, setView] = useViewMode('products')

  const { data, isLoading, isFetching } = productsApi.useList({
    page,
    page_size: PAGE_SIZE,
    search: debouncedSearch,
    category: filters.category,
    bound: filters.bound === 'all' ? undefined : filters.bound,
  })
  const del = productsApi.useDelete()
  const selection = useSelection(data?.items.map((x) => x.id) ?? [])

  const [formOpen, setFormOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [editing, setEditing] = useState<Product | null>(null)
  const [deleting, setDeleting] = useState<Product | null>(null)
  const [labelsFor, setLabelsFor] = useState<Product | null>(null)
  const [details, setDetails] = useState<Product | null>(null)
  const filtered = !!debouncedSearch || filters.category !== 'all' || filters.bound !== 'all'

  // /products?new=1 (linked from Scan when a product is unknown) opens the create dialog.
  const wantsNew = manage && params.get('new') === '1'
  const onFormOpenChange = (open: boolean) => {
    setFormOpen(open)
    if (!open && wantsNew)
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          next.delete('new')
          return next
        },
        { replace: true },
      )
  }

  const openCreate = () => {
    setEditing(null)
    setFormOpen(true)
  }

  const exportCsv = async () => {
    try {
      await downloadFile('/products/export.csv', 'products.csv')
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const confirmDelete = async () => {
    if (!deleting) return
    try {
      await del.mutateAsync(deleting.id)
      toast.success(t('Product "{name}" deleted', { name: deleting.name }))
      setDeleting(null)
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const actions: ProductActions = {
    manage,
    selection,
    onEdit: (p) => {
      setEditing(p)
      setFormOpen(true)
    },
    onDelete: setDeleting,
    onLabels: setLabelsFor,
    onShowLabels: (p) => navigate(`/labels?q=${encodeURIComponent(p.sku)}`),
    onScheduled: () => navigate('/updates?tab=scheduled'),
    onDetails: setDetails,
  }

  const empty = (
    <EmptyState
      icon={PackageIcon}
      title={filtered ? t('No matching products') : t('No products yet')}
      description={
        filtered ? t('Try adjusting your filters.') : t('Add products one by one or import them from a CSV.')
      }
      action={
        manage &&
        !filtered && (
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setImportOpen(true)}>
              <UploadIcon /> {t('Import CSV')}
            </Button>
            <Button onClick={openCreate}>
              <PlusIcon /> {t('New product')}
            </Button>
          </div>
        )
      }
    />
  )

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('Products')}
        actions={
          manage && (
            <>
              <Button variant="outline" onClick={exportCsv}>
                <DownloadIcon /> {t('Export')}
              </Button>
              <Button variant="outline" onClick={() => setImportOpen(true)}>
                <UploadIcon /> {t('Import CSV')}
              </Button>
              <Button onClick={openCreate}>
                <PlusIcon /> {t('New product')}
              </Button>
            </>
          )
        }
      />

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <SearchInput value={search} onChange={setSearch} placeholder={t('Search name, SKU or barcode…')} />
        <Select value={filters.category} onValueChange={(v) => setFilter('category', v)}>
          <SelectTrigger className="w-full sm:w-44" aria-label={t('Filter by category')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('All categories')}</SelectItem>
            {categories.data?.map((c) => (
              <SelectItem key={c} value={c}>
                {c}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={filters.bound} onValueChange={(v) => setFilter('bound', v)}>
          <SelectTrigger className="w-full sm:w-44" aria-label={t('Filter by labels')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('With or without labels')}</SelectItem>
            <SelectItem value="true">{t('On a label')}</SelectItem>
            <SelectItem value="false">{t('Not on any label')}</SelectItem>
          </SelectContent>
        </Select>
        <RefreshButton queryKey="products" />
        <ViewToggle value={view} onChange={setView} className="sm:ml-auto" />
      </div>

      {view === 'grid' ? (
        isLoading ? (
          <div className={GRID}>
            {Array.from({ length: 8 }, (_, i) => (
              <Skeleton key={i} className="h-52 rounded-xl" />
            ))}
          </div>
        ) : !data?.items.length ? (
          <Card>{empty}</Card>
        ) : (
          <div className={cn(GRID, isFetching && 'opacity-70 transition-opacity')} aria-busy={isFetching}>
            {data.items.map((p) => (
              <ProductCard key={p.id} product={p} actions={actions} />
            ))}
          </div>
        )
      ) : (
        <ProductTable
          items={data?.items}
          isLoading={isLoading}
          isFetching={isFetching}
          empty={empty}
          actions={actions}
        />
      )}

      {data && (
        <DataPagination
          page={data.page}
          pages={data.pages}
          total={data.total}
          pageSize={data.page_size}
          onPageChange={setPage}
          noun="products"
        />
      )}

      <ProductFormDialog
        open={formOpen || wantsNew}
        onOpenChange={onFormOpenChange}
        product={wantsNew ? null : editing}
      />
      <ProductImportDialog open={importOpen} onOpenChange={setImportOpen} />
      <DetailsDialog
        open={!!details}
        onOpenChange={(o) => !o && setDetails(null)}
        title={details?.name}
        description={details && <span className="font-mono">{details.sku}</span>}
        top={
          details && (
            <div className="space-y-3">
              {details.images.length > 0 && (
                <div className="flex gap-2 overflow-x-auto">
                  {details.images.map((img) => (
                    <ProductImage
                      key={img}
                      path={img}
                      alt={details.name}
                      className="size-24 shrink-0 rounded-md border bg-white"
                    />
                  ))}
                </div>
              )}
              <div className="tabular-nums">
                <PriceBlock product={details} large />
              </div>
              {details.barcode && <Barcode value={details.barcode} className="w-56" svgClassName="h-12" />}
            </div>
          )
        }
        rows={
          details
            ? [
                [t('Category'), details.category],
                [t('Unit'), details.unit],
                details.unit_price && [t('Unit price'), details.unit_price],
                details.origin && [t('Origin'), details.origin],
                details.promo && [t('Promotion'), details.promo],
                details.url && [
                  t('Link'),
                  <a
                    key="url"
                    href={details.url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-primary underline-offset-4 hover:underline"
                  >
                    {details.url}
                  </a>,
                ],
                details.description && [t('Description'), details.description],
                ...Object.entries(details.extra).map(([k, v]): [string, string] => [k, String(v)]),
                [t('Labels'), details.label_count],
                details.pending_changes > 0 && [
                  t('Scheduled changes'),
                  `${details.pending_changes}${details.next_change_at ? ` · ${formatDateTime(details.next_change_at)}` : ''}`,
                ],
                [t('Created'), formatDateTime(details.created_at)],
                [t('Last updated'), formatDateTime(details.updated_at)],
              ]
            : []
        }
        onEdit={manage && details ? () => actions.onEdit(details) : undefined}
      />
      <ProductLabelsDialog product={labelsFor} onOpenChange={(o) => !o && setLabelsFor(null)} />
      {manage && (
        <BulkDeleteBar
          selection={selection}
          path="/products/bulk-delete"
          noun={tk('products')}
          pageCount={data?.items.length ?? 0}
          invalidate={['products', 'labels', 'jobs', 'schedules']}
          description={t('Labels showing these products switch to “Not assigned”. This cannot be undone.')}
          nameOf={(id) => data?.items.find((x) => x.id === id)?.name}
        />
      )}
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={t('Delete "{name}"?', { name: deleting?.name ?? '' })}
        description={
          deleting?.label_count
            ? t('{label_count} label(s) show this product. They will switch to "Not assigned".', {
                label_count: deleting.label_count,
              })
            : t('This permanently deletes the product.')
        }
        onConfirm={confirmDelete}
        loading={del.isPending}
      />
    </div>
  )
}

const GRID = 'grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5'

// ---- List view ------------------------------------------------------------------------------

function ProductTable({
  items,
  isLoading,
  isFetching,
  empty,
  actions,
}: {
  items: Product[] | undefined
  isLoading: boolean
  isFetching: boolean
  empty: React.ReactNode
  actions: ProductActions
}) {
  const { manage, selection } = actions
  const colCount = manage ? 7 : 5
  return (
    <Card className="overflow-hidden py-0">
      <Table aria-busy={isFetching}>
        <TableHeader>
          <TableRow className="bg-muted/40">
            {manage && <SelectAllHead selection={selection} />}
            <TableHead className="pl-4">{t('Product')}</TableHead>
            <TableHead className="hidden md:table-cell">{t('Barcode')}</TableHead>
            <TableHead className="text-right">{t('Price')}</TableHead>
            <TableHead className="hidden lg:table-cell">{t('Category')}</TableHead>
            <TableHead className="text-right">{t('Labels')}</TableHead>
            {manage && <TableHead className="w-12" />}
          </TableRow>
        </TableHeader>
        <TableBody>
          {isLoading ? (
            <TableSkeleton cols={colCount} />
          ) : !items?.length ? (
            <TableRow className="hover:bg-transparent">
              <TableCell colSpan={colCount}>{empty}</TableCell>
            </TableRow>
          ) : (
            items.map((p) => (
              <TableRow key={p.id} className="cursor-pointer" onClick={() => actions.onDetails(p)}>
                {manage && <SelectCell selection={selection} id={p.id} label={p.name} />}
                <TableCell className="max-w-80 pl-4">
                  <div className="flex items-center gap-3">
                    {p.images[0] ? (
                      <ProductImage path={p.images[0]} className="size-10 shrink-0 rounded-md border bg-white" />
                    ) : (
                      <div className="size-10 shrink-0 rounded-md border border-dashed" aria-hidden />
                    )}
                    <div className="min-w-0">
                      <div className="truncate font-medium">{p.name}</div>
                      <div className="font-mono text-xs text-muted-foreground">
                        {p.sku}
                        {p.unit && <span className="font-sans"> · {p.unit}</span>}
                      </div>
                    </div>
                  </div>
                </TableCell>
                <TableCell className="hidden md:table-cell">
                  {p.barcode ? (
                    <Barcode value={p.barcode} className="w-44" svgClassName="h-8" />
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  <PriceBlock product={p} />
                </TableCell>
                <TableCell className="hidden lg:table-cell">
                  {p.category ? <Badge variant="outline">{p.category}</Badge> : '—'}
                </TableCell>
                <TableCell className="text-right tabular-nums" {...stopRowClick}>
                  <LabelCount product={p} actions={actions} />
                </TableCell>
                {manage && (
                  <TableCell {...stopRowClick}>
                    <ProductMenu product={p} actions={actions} />
                  </TableCell>
                )}
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </Card>
  )
}

// ---- Grid view ------------------------------------------------------------------------------

function ProductCard({ product: p, actions }: { product: Product; actions: ProductActions }) {
  const { manage, selection } = actions
  const selected = selection.isSelected(p.id)
  return (
    <Card className={cn('relative gap-3 py-4 transition-shadow hover:shadow-md', selected && 'ring-2 ring-primary')}>
      <div className="flex items-start gap-2 px-4">
        <div className="min-w-0 flex-1">
          {p.category ? (
            <Badge variant="outline" className="max-w-full truncate">
              {p.category}
            </Badge>
          ) : (
            <span className="text-xs text-muted-foreground">—</span>
          )}
        </div>
        {manage && (
          <div className="-mt-1.5 flex items-center gap-1">
            <ProductMenu product={p} actions={actions} />
            <Checkbox
              className="size-5 rounded-full"
              checked={selected}
              onCheckedChange={(v) => selection.toggle(p.id, v === true)}
              aria-label={t('Select {name}', { name: p.name })}
            />
          </div>
        )}
      </div>

      <button
        type="button"
        className="group/title min-w-0 cursor-pointer px-4 text-left disabled:cursor-default"
        onClick={() => manage && actions.onEdit(p)}
        disabled={!manage}
        title={manage ? t('Edit') : undefined}
      >
        <div className="line-clamp-2 min-h-12 text-lg leading-6 font-semibold transition-colors group-enabled/title:group-hover/title:text-primary">
          {p.name}
        </div>
        <div className="mt-1 truncate font-mono text-xs text-muted-foreground">
          {p.sku}
          {p.unit && <span className="font-sans"> · {p.unit}</span>}
        </div>
      </button>

      <div className="flex items-end justify-between gap-3 px-4 tabular-nums">
        <PriceBlock product={p} large />
        {p.images[0] && (
          <ProductImage path={p.images[0]} alt={p.name} className="size-16 shrink-0 rounded-md border bg-white" />
        )}
      </div>

      <div className="mt-auto flex items-center justify-between gap-2 border-t px-4 pt-3">
        {p.barcode ? (
          <Barcode value={p.barcode} className="flex-1" />
        ) : (
          <span className="text-xs text-muted-foreground">{t('No barcode')}</span>
        )}
        <LabelCount product={p} actions={actions} />
      </div>
    </Card>
  )
}

// ---- Shared pieces --------------------------------------------------------------------------

function PriceBlock({ product: p, large = false }: { product: Product; large?: boolean }) {
  return (
    <div className={cn(large && 'flex flex-wrap items-baseline gap-x-2')}>
      <div className={cn('font-medium', large && 'text-2xl font-semibold tracking-tight')}>
        {formatPrice(p.price, p.currency)}
      </div>
      {p.old_price && (
        <div className={cn('text-muted-foreground line-through', large ? 'text-sm' : 'text-xs')}>
          {formatPrice(p.old_price, p.currency)}
        </div>
      )}
      {p.next_change_at && (
        <Tooltip>
          <TooltipTrigger asChild>
            <Link
              to="/updates?tab=scheduled"
              className={cn(
                'inline-flex items-center gap-1 text-xs text-sky-700 dark:text-sky-400',
                large ? 'basis-full' : 'mt-0.5',
              )}
            >
              <CalendarClockIcon className="size-3" />
              {t('Scheduled')}
            </Link>
          </TooltipTrigger>
          <TooltipContent>
            {t('{n} change(s) scheduled, next on {when}', {
              n: p.pending_changes,
              when: formatDateTime(p.next_change_at),
            })}
          </TooltipContent>
        </Tooltip>
      )}
    </div>
  )
}

function LabelCount({ product: p, actions }: { product: Product; actions: ProductActions }) {
  if (actions.manage)
    return (
      <Button
        variant="ghost"
        size="icon"
        className={cn('relative', !p.label_count && 'text-muted-foreground')}
        onClick={() => actions.onLabels(p)}
        aria-label={t('Labels of {name}: {label_count}', { name: p.name, label_count: p.label_count })}
      >
        <TabletIcon />
        <span className="absolute top-0 right-0 min-w-4 rounded-full bg-primary px-1 text-[10px] leading-4 text-primary-foreground tabular-nums">
          {p.label_count}
        </span>
      </Button>
    )
  return p.label_count > 0 ? (
    <Link to={`/labels?q=${encodeURIComponent(p.sku)}`} className="underline-offset-4 hover:underline">
      {p.label_count}
    </Link>
  ) : (
    <span className="text-muted-foreground">0</span>
  )
}

function ProductMenu({ product: p, actions }: { product: Product; actions: ProductActions }) {
  return (
    <RowActions
      label={p.name}
      onEdit={() => actions.onEdit(p)}
      onDelete={() => actions.onDelete(p)}
      extra={[
        { label: t('Assign / unassign labels'), icon: TabletIcon, onSelect: () => actions.onLabels(p) },
        ...(p.label_count
          ? [{ label: t('Show in label list'), icon: ListIcon, onSelect: () => actions.onShowLabels(p) }]
          : []),
        ...(p.pending_changes
          ? [{ label: t('Scheduled changes'), icon: CalendarClockIcon, onSelect: actions.onScheduled }]
          : []),
      ]}
    />
  )
}
