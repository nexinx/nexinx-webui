import { CalendarClockIcon, DownloadIcon, ListIcon, PackageIcon, PlusIcon, TagsIcon, UploadIcon } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'

import { ConfirmDialog } from '@/components/common/confirm-dialog'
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
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { downloadFile, productsApi, useProductCategories } from '@/features/resources'
import { useAuth } from '@/hooks/use-auth'
import { useListState } from '@/hooks/use-list-state'
import { getErrorMessage } from '@/lib/api'
import { formatDateTime, formatPrice } from '@/lib/format'
import { canManage } from '@/lib/permissions'
import type { Product } from '@/lib/types'

import { ProductFormDialog } from './product-form-dialog'
import { ProductImportDialog } from './product-import-dialog'
import { ProductLabelsDialog } from './product-labels-dialog'
import { t } from '@/i18n'

const PAGE_SIZE = 20
const FILTERS = ['category', 'bound'] as const

export default function ProductsPage() {
  const { user } = useAuth()
  const manage = canManage(user)
  const { page, search, debouncedSearch, filters, setPage, setSearch, setFilter } = useListState(FILTERS)
  const categories = useProductCategories()
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()

  const { data, isLoading, isFetching } = productsApi.useList({
    page,
    page_size: PAGE_SIZE,
    search: debouncedSearch,
    category: filters.category,
    bound: filters.bound === 'all' ? undefined : filters.bound,
  })
  const del = productsApi.useDelete()

  const [formOpen, setFormOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [editing, setEditing] = useState<Product | null>(null)
  const [deleting, setDeleting] = useState<Product | null>(null)
  const [labelsFor, setLabelsFor] = useState<Product | null>(null)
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
      toast.success(`Product "${deleting.name}" deleted`)
      setDeleting(null)
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const colCount = manage ? 6 : 5

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('Products')}
        description={t(
          t('Items and prices shown on labels. Change a price now or schedule it; labels follow automatically.'),
        )}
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
      </div>

      <Card className="overflow-hidden py-0">
        <Table aria-busy={isFetching}>
          <TableHeader>
            <TableRow className="bg-muted/40">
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
            ) : !data?.items.length ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={colCount}>
                  <EmptyState
                    icon={PackageIcon}
                    title={filtered ? t('No matching products') : t('No products yet')}
                    description={
                      filtered
                        ? t('Try adjusting your filters.')
                        : t('Add products one by one or import them from a CSV.')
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
                </TableCell>
              </TableRow>
            ) : (
              data.items.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="max-w-72 pl-4">
                    <div className="truncate font-medium">{p.name}</div>
                    <div className="font-mono text-xs text-muted-foreground">
                      {p.sku}
                      {p.unit && <span className="font-sans"> · {p.unit}</span>}
                    </div>
                  </TableCell>
                  <TableCell className="hidden font-mono text-sm text-muted-foreground md:table-cell">
                    {p.barcode ?? '—'}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    <div className="font-medium">{formatPrice(p.price, p.currency)}</div>
                    {p.old_price && (
                      <div className="text-xs text-muted-foreground line-through">
                        {formatPrice(p.old_price, p.currency)}
                      </div>
                    )}
                    {p.next_change_at && (
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Link
                            to="/updates?tab=scheduled"
                            className="mt-0.5 inline-flex items-center gap-1 text-xs text-sky-700 dark:text-sky-400"
                          >
                            <CalendarClockIcon className="size-3" />
                            Scheduled
                          </Link>
                        </TooltipTrigger>
                        <TooltipContent>
                          {p.pending_changes} change(s) scheduled, next on {formatDateTime(p.next_change_at)}
                        </TooltipContent>
                      </Tooltip>
                    )}
                  </TableCell>
                  <TableCell className="hidden lg:table-cell">
                    {p.category ? <Badge variant="outline">{p.category}</Badge> : '—'}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {manage ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        className={p.label_count ? 'tabular-nums' : 'text-muted-foreground tabular-nums'}
                        onClick={() => setLabelsFor(p)}
                        aria-label={t('Labels of {name}: {label_count}', { name: p.name, label_count: p.label_count })}
                      >
                        <TagsIcon />
                        {p.label_count}
                      </Button>
                    ) : p.label_count > 0 ? (
                      <Link
                        to={`/labels?q=${encodeURIComponent(p.sku)}`}
                        className="underline-offset-4 hover:underline"
                      >
                        {p.label_count}
                      </Link>
                    ) : (
                      <span className="text-muted-foreground">0</span>
                    )}
                  </TableCell>
                  {manage && (
                    <TableCell>
                      <RowActions
                        label={p.name}
                        onEdit={() => {
                          setEditing(p)
                          setFormOpen(true)
                        }}
                        onDelete={() => setDeleting(p)}
                        extra={[
                          { label: t('Assign / unassign labels'), icon: TagsIcon, onSelect: () => setLabelsFor(p) },
                          ...(p.label_count
                            ? [
                                {
                                  label: t('Show in label list'),
                                  icon: ListIcon,
                                  onSelect: () => navigate(`/labels?q=${encodeURIComponent(p.sku)}`),
                                },
                              ]
                            : []),
                          ...(p.pending_changes
                            ? [
                                {
                                  label: t('Scheduled changes'),
                                  icon: CalendarClockIcon,
                                  onSelect: () => navigate('/updates?tab=scheduled'),
                                },
                              ]
                            : []),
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
          noun="products"
        />
      )}

      <ProductFormDialog
        open={formOpen || wantsNew}
        onOpenChange={onFormOpenChange}
        product={wantsNew ? null : editing}
      />
      <ProductImportDialog open={importOpen} onOpenChange={setImportOpen} />
      <ProductLabelsDialog product={labelsFor} onOpenChange={(o) => !o && setLabelsFor(null)} />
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
