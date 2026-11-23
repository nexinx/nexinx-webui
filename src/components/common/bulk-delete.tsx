import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Trash2Icon, XIcon } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { ConfirmDialog } from '@/components/common/confirm-dialog'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { TableCell, TableHead } from '@/components/ui/table'
import type { Selection } from '@/hooks/use-selection'
import { t } from '@/i18n'
import { api, getErrorMessage } from '@/lib/api'

interface BulkDeleteResult {
  deleted: string[]
  failed: { id: string; error: string }[]
}

/** Header cell with a "select all on this page" checkbox. */
export function SelectAllHead({ selection, label }: { selection: Selection; label?: string }) {
  return (
    <TableHead className="w-10 pl-4">
      <Checkbox
        checked={selection.allSelected ? true : selection.someSelected ? 'indeterminate' : false}
        onCheckedChange={(v) => selection.toggleAll(v === true)}
        aria-label={label ?? t('Select all on this page')}
      />
    </TableHead>
  )
}

/** Row cell with a checkbox; clicks do not reach the row. */
export function SelectCell({ selection, id, label }: { selection: Selection; id: string; label: string }) {
  return (
    <TableCell className="w-10 pl-4" onClick={(e) => e.stopPropagation()}>
      <Checkbox
        checked={selection.isSelected(id)}
        onCheckedChange={(v) => selection.toggle(id, v === true)}
        aria-label={t('Select {name}', { name: label })}
      />
    </TableCell>
  )
}

/**
 * Floating "N selected · Delete" bar. Deletes through POST {path}; items the API refuses
 * (e.g. an area that still has racks) are reported and stay selected.
 */
export function BulkDeleteBar({
  selection,
  path,
  noun,
  pageCount,
  invalidate,
  description,
  nameOf,
}: {
  selection: Selection
  /** e.g. "/products/bulk-delete" */
  path: string
  /** plural noun shown in texts, e.g. "products" */
  noun: string
  /** number of items on the current page (for "Select all") */
  pageCount: number
  /** query keys to refresh afterwards */
  invalidate: string[]
  description?: string
  nameOf?: (id: string) => string | undefined
}) {
  const qc = useQueryClient()
  const [confirming, setConfirming] = useState(false)
  const remove = useMutation({
    mutationFn: async (ids: string[]) => (await api.post<BulkDeleteResult>(path, { ids })).data,
    onSettled: () => Promise.all([...invalidate, 'dashboard'].map((k) => qc.invalidateQueries({ queryKey: [k] }))),
  })

  if (!selection.count) return null

  const run = async () => {
    try {
      const res = await remove.mutateAsync(selection.selected)
      for (const id of res.deleted) selection.toggle(id, false)
      if (res.deleted.length) toast.success(t('{n} {noun} deleted', { n: res.deleted.length, noun: t(noun) }))
      if (res.failed.length) {
        toast.error(t('{n} could not be deleted', { n: res.failed.length }), {
          description: res.failed
            .slice(0, 5)
            .map((f) => `${nameOf?.(f.id) ?? ''}${nameOf?.(f.id) ? ': ' : ''}${t(f.error)}`)
            .join('\n'),
          duration: 10_000,
        })
      }
      setConfirming(false)
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  return (
    <>
      <div
        role="toolbar"
        aria-label={t('Selection')}
        className="fixed bottom-6 left-1/2 z-40 flex -translate-x-1/2 items-center gap-2 rounded-full border bg-card py-1.5 pr-1.5 pl-4 shadow-lg animate-in fade-in slide-in-from-bottom-4"
      >
        <span className="text-sm font-medium whitespace-nowrap tabular-nums">
          {t('{n} selected', { n: selection.count })}
        </span>
        {!selection.allSelected && pageCount > selection.count && (
          <Button variant="ghost" size="sm" onClick={() => selection.toggleAll(true)}>
            {t('Select all ({n})', { n: pageCount })}
          </Button>
        )}
        <Button variant="ghost" size="sm" onClick={selection.clear}>
          <XIcon /> {t('Clear')}
        </Button>
        <Button
          size="sm"
          className="bg-destructive text-white hover:bg-[color-mix(in_oklch,var(--destructive),black_15%)]"
          onClick={() => setConfirming(true)}
        >
          <Trash2Icon /> {t('Delete')}
        </Button>
      </div>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={t('Delete {n} {noun}?', { n: selection.count, noun: t(noun) })}
        description={description ?? t('This permanently deletes the selected items. This cannot be undone.')}
        confirmLabel={t('Delete {n}', { n: selection.count })}
        onConfirm={run}
        loading={remove.isPending}
      />
    </>
  )
}
