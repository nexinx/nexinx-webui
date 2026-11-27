import { CopyIcon, FlowerIcon, PlusIcon, StarIcon, StarOffIcon } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'

import { ConfirmDialog } from '@/components/common/confirm-dialog'
import { stopRowClick } from '@/components/common/details-dialog'
import { DataPagination } from '@/components/common/data-pagination'
import { EmptyState } from '@/components/common/empty-state'
import { PageHeader } from '@/components/common/page-header'
import { RowActions } from '@/components/common/row-actions'
import { SearchInput } from '@/components/common/search-input'
import { TableSkeleton } from '@/components/common/table-skeleton'
import { ViewToggle } from '@/components/common/view-toggle'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { templatesApi, useDisplaySizes, useDuplicateTemplate, useSetDefaultTemplate } from '@/features/resources'
import { useAuth } from '@/hooks/use-auth'
import { useListState } from '@/hooks/use-list-state'
import { useViewMode } from '@/hooks/use-view-mode'
import { getErrorMessage } from '@/lib/api'
import { formatDate, timeAgo } from '@/lib/format'
import { canManage } from '@/lib/permissions'
import type { ColorMode, Template } from '@/lib/types'

import { COLOR_MODE_INKS, COLOR_MODE_LABELS, INK } from './ink'
import { TemplatePreview } from './template-preview'
import { t, tk } from '@/i18n'
import { BulkDeleteBar, SelectAllHead, SelectCell } from '@/components/common/bulk-delete'
import { Checkbox } from '@/components/ui/checkbox'
import { useSelection } from '@/hooks/use-selection'
import { cn } from '@/lib/utils'

const PAGE_SIZE = 12
const FILTERS = ['size', 'color'] as const

function InkDots({ mode }: { mode: ColorMode }) {
  return (
    <span className="inline-flex -space-x-1" title={t(COLOR_MODE_LABELS[mode])}>
      {COLOR_MODE_INKS[mode].map((c) => (
        <span key={c} className="size-3 rounded-full border border-border" style={{ background: INK[c] }} />
      ))}
    </span>
  )
}

function DefaultBadge({ tpl }: { tpl: Template }) {
  if (!tpl.is_default) return null
  return (
    <Badge
      className="gap-1 bg-amber-500/15 text-amber-700 dark:text-amber-400"
      title={t('Default template for {size}" labels', { size: tpl.size })}
    >
      <StarIcon className="size-3 fill-current" /> {t('Default')}
    </Badge>
  )
}

function InactiveBadge({ tpl }: { tpl: Template }) {
  if (tpl.is_active) return null
  return (
    <Badge variant="outline" className="text-muted-foreground">
      {t('Inactive')}
    </Badge>
  )
}

export default function TemplatesPage() {
  const { user } = useAuth()
  const manage = canManage(user)
  const navigate = useNavigate()
  const { page, search, debouncedSearch, filters, setPage, setSearch, setFilter } = useListState(FILTERS)
  const sizes = useDisplaySizes()
  const [view, setView] = useViewMode('templates', 'grid')

  const { data, isLoading } = templatesApi.useList({
    page,
    page_size: PAGE_SIZE,
    search: debouncedSearch,
    size: filters.size,
    color_mode: filters.color,
  })
  const del = templatesApi.useDelete()
  const selection = useSelection(data?.items.map((x) => x.id) ?? [])
  const duplicate = useDuplicateTemplate()
  const setDefault = useSetDefaultTemplate()
  const [deleting, setDeleting] = useState<Template | null>(null)
  const filtered = !!debouncedSearch || filters.size !== 'all' || filters.color !== 'all'

  const onDuplicate = async (tpl: Template) => {
    try {
      const copy = await duplicate.mutateAsync(tpl.id)
      toast.success(t('Created "{name}"', { name: copy.name }), {
        action: { label: t('Open'), onClick: () => navigate(`/templates/${copy.id}`) },
      })
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const onSetDefault = async (tpl: Template, isDefault: boolean) => {
    try {
      await setDefault.mutateAsync({ id: tpl.id, isDefault })
      toast.success(
        isDefault
          ? t('"{name}" is now the default for {size}" labels', { name: tpl.name, size: tpl.size })
          : t('"{name}" is no longer the default', { name: tpl.name }),
        {
          description: isDefault
            ? t('Used for new labels of this size and labels set to Automatic.')
            : t('The newest active {size}" template is used instead.', { size: tpl.size }),
        },
      )
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const actionsFor = (tpl: Template) => (
    <RowActions
      label={tpl.name}
      onEdit={() => navigate(`/templates/${tpl.id}`)}
      extra={[
        tpl.is_default
          ? { label: t('Remove default'), icon: StarOffIcon, onSelect: () => onSetDefault(tpl, false) }
          : {
              label: t('Set as default for {size}"', { size: tpl.size }),
              icon: StarIcon,
              onSelect: () =>
                tpl.is_active
                  ? onSetDefault(tpl, true)
                  : toast.error(t('Activate the template before making it the default')),
            },
        { label: t('Duplicate'), icon: CopyIcon, onSelect: () => onDuplicate(tpl) },
      ]}
      onDelete={() => setDeleting(tpl)}
    />
  )

  const confirmDelete = async () => {
    if (!deleting) return
    try {
      await del.mutateAsync(deleting.id)
      toast.success(t('Template "{name}" deleted', { name: deleting.name }))
      setDeleting(null)
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('Templates')}
        description={t('Label layouts rendered on your ePaper displays.')}
        actions={
          manage && (
            <Button asChild>
              <Link to="/templates/new">
                <PlusIcon /> {t('New template')}
              </Link>
            </Button>
          )
        }
      />

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <SearchInput value={search} onChange={setSearch} placeholder={t('Search templates…')} />
        <Select value={filters.size} onValueChange={(v) => setFilter('size', v)}>
          <SelectTrigger className="w-full sm:w-40" aria-label={t('Filter by display size')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('All sizes')}</SelectItem>
            {sizes.data?.map((s) => (
              <SelectItem key={s.size} value={s.size}>
                {s.size}&quot; ({s.width}×{s.height})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={filters.color} onValueChange={(v) => setFilter('color', v)}>
          <SelectTrigger className="w-full sm:w-52" aria-label={t('Filter by colour mode')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('All colour modes')}</SelectItem>
            {(Object.keys(COLOR_MODE_LABELS) as ColorMode[]).map((m) => (
              <SelectItem key={m} value={m}>
                {t(COLOR_MODE_LABELS[m])}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <ViewToggle value={view} onChange={setView} className="sm:ml-auto" />
      </div>

      {view === 'list' ? (
        <Card className="overflow-hidden py-0">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40">
                {manage && <SelectAllHead selection={selection} />}
                <TableHead className="pl-4">{t('Template')}</TableHead>
                <TableHead>{t('Size')}</TableHead>
                <TableHead className="hidden md:table-cell">{t('Colours')}</TableHead>
                <TableHead>{t('Status')}</TableHead>
                <TableHead className="hidden text-right lg:table-cell">{t('Racks')}</TableHead>
                <TableHead className="hidden lg:table-cell">{t('Updated')}</TableHead>
                {manage && <TableHead className="w-12" />}
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableSkeleton cols={manage ? 8 : 6} />
              ) : !data?.items.length ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={manage ? 8 : 6}>
                    <EmptyState
                      icon={FlowerIcon}
                      title={filtered ? t('No matching templates') : t('No templates yet')}
                      description={
                        filtered
                          ? t('Try adjusting your filters.')
                          : t('Design your first label layout for your ePaper displays.')
                      }
                    />
                  </TableCell>
                </TableRow>
              ) : (
                data.items.map((tpl) => (
                  <TableRow key={tpl.id} className="cursor-pointer" onClick={() => navigate(`/templates/${tpl.id}`)}>
                    {manage && <SelectCell selection={selection} id={tpl.id} label={tpl.name} />}
                    <TableCell className="pl-4">
                      <div className="flex items-center gap-3">
                        <div className="flex h-12 w-24 shrink-0 items-center justify-center rounded-md bg-muted/50 p-1">
                          <TemplatePreview
                            width={tpl.width}
                            height={tpl.height}
                            elements={tpl.elements}
                            className="max-h-full max-w-full drop-shadow-sm"
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="truncate font-medium">{tpl.name}</div>
                          {tpl.description && (
                            <div className="max-w-xs truncate text-xs text-muted-foreground">{tpl.description}</div>
                          )}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {tpl.size}&quot;{' '}
                      <span className="text-xs text-muted-foreground">
                        {tpl.width}×{tpl.height}
                      </span>
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      <InkDots mode={tpl.color_mode} />
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <DefaultBadge tpl={tpl} />
                        <InactiveBadge tpl={tpl} />
                        {tpl.is_active && !tpl.is_default && (
                          <span className="text-xs text-muted-foreground">{t('Active')}</span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="hidden text-right tabular-nums lg:table-cell">{tpl.rack_count}</TableCell>
                    <TableCell className="hidden text-muted-foreground lg:table-cell">
                      {timeAgo(tpl.updated_at)}
                    </TableCell>
                    {manage && <TableCell {...stopRowClick}>{actionsFor(tpl)}</TableCell>}
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </Card>
      ) : isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-64 rounded-xl" />
          ))}
        </div>
      ) : !data?.items.length ? (
        <Card>
          <EmptyState
            icon={FlowerIcon}
            title={filtered ? t('No matching templates') : t('No templates yet')}
            description={
              filtered
                ? t('Try adjusting your filters.')
                : t('Design your first label layout for your ePaper displays.')
            }
            action={
              manage &&
              !filtered && (
                <Button asChild>
                  <Link to="/templates/new">
                    <PlusIcon /> {t('New template')}
                  </Link>
                </Button>
              )
            }
          />
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.items.map((tpl) => (
            <Card
              key={tpl.id}
              className={cn(
                'group relative gap-0 overflow-hidden py-0 transition-shadow hover:shadow-md',
                selection.isSelected(tpl.id) && 'ring-2 ring-primary',
              )}
            >
              {manage && (
                <div className="absolute top-3 right-3 z-10 rounded-full bg-card">
                  <Checkbox
                    className="size-5 rounded-full"
                    checked={selection.isSelected(tpl.id)}
                    onCheckedChange={(v) => selection.toggle(tpl.id, v === true)}
                    aria-label={t('Select {name}', { name: tpl.name })}
                  />
                </div>
              )}
              <Link
                to={`/templates/${tpl.id}`}
                className="flex h-44 items-center justify-center bg-muted/50 p-5 focus-visible:outline-none"
                aria-label={t('Open {name}', { name: tpl.name })}
              >
                <TemplatePreview
                  width={tpl.width}
                  height={tpl.height}
                  elements={tpl.elements}
                  className="max-h-full max-w-full drop-shadow-md transition-transform group-hover:scale-[1.02]"
                />
              </Link>
              <CardContent className="flex items-start justify-between gap-2 border-t p-4">
                <div className="min-w-0 space-y-1.5">
                  <Link to={`/templates/${tpl.id}`} className="block truncate font-medium hover:underline">
                    {tpl.name}
                  </Link>
                  <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                    <Badge variant="secondary">{tpl.size}&quot;</Badge>
                    {tpl.is_default && (
                      <Badge
                        className="gap-1 bg-amber-500/15 text-amber-700 dark:text-amber-400"
                        title={t('Default template for {size}" labels', { size: tpl.size })}
                      >
                        <StarIcon className="size-3 fill-current" /> {t('Default')}
                      </Badge>
                    )}
                    <InkDots mode={tpl.color_mode} />
                    <span>·</span>
                    <span>{t('{n} rack(s)', { n: tpl.rack_count })}</span>
                    {!tpl.is_active && (
                      <Badge variant="outline" className="text-muted-foreground">
                        {t('Inactive')}
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {t('Updated {date}', { date: formatDate(tpl.updated_at) })}
                  </p>
                </div>
                {manage && actionsFor(tpl)}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {data && (
        <DataPagination
          page={data.page}
          pages={data.pages}
          total={data.total}
          pageSize={data.page_size}
          onPageChange={setPage}
          noun="templates"
        />
      )}

      {manage && (
        <BulkDeleteBar
          selection={selection}
          path="/templates/bulk-delete"
          noun={tk('templates')}
          pageCount={data?.items.length ?? 0}
          invalidate={['templates', 'racks']}
          description={t('Racks using them as default template are left without one. This cannot be undone.')}
          nameOf={(id) => data?.items.find((x) => x.id === id)?.name}
        />
      )}
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={t('Delete "{name}"?', { name: deleting?.name ?? '' })}
        description={
          deleting?.rack_count
            ? t('{rack_count} rack(s) use this as their default template and will be left without one.', {
                rack_count: deleting.rack_count,
              })
            : t('This permanently deletes the template. This cannot be undone.')
        }
        onConfirm={confirmDelete}
        loading={del.isPending}
      />
    </div>
  )
}
