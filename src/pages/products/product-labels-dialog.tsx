import { Loader2Icon, TagIcon, UnlinkIcon } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { LabelStatusBadge } from '@/components/common/badges'
import { Field } from '@/components/common/field'
import { ScanInput } from '@/components/common/scan-input'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { labelsApi, useBindLabel, useScanBind, useUnbindLabel } from '@/features/resources'
import { getErrorMessage } from '@/lib/api'
import { formatLocation, formatPrice } from '@/lib/format'
import { LABEL_SIZES } from '@/lib/labels'
import { loadPref, savePref } from '@/lib/storage'
import type { ColorMode, Label, Product } from '@/lib/types'
import { COLOR_MODE_LABELS } from '@/pages/templates/ink'
import { t } from '@/i18n'

interface NewLabelDefaults {
  size: string
  colorMode: ColorMode
}

/** Assign labels to a product (scan / type a tag ID or pick a free label) and unassign them. */
export function ProductLabelsDialog({
  product,
  onOpenChange,
}: {
  product: Product | null
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Dialog open={!!product} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        {product && <ProductLabels key={product.id} product={product} />}
      </DialogContent>
    </Dialog>
  )
}

function ProductLabels({ product }: { product: Product }) {
  const assigned = labelsApi.useList({ product_id: product.id, page_size: 100 })
  const free = labelsApi.useList({ bound: false, page_size: 100 })
  const scanBind = useScanBind()
  const bind = useBindLabel()
  const unbind = useUnbindLabel()

  const [tag, setTag] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [defaults, setDefaultsState] = useState<NewLabelDefaults>(() => {
    const saved = loadPref<Partial<NewLabelDefaults>>('scan-defaults', {})
    return { size: saved.size ?? '2.9', colorMode: saved.colorMode ?? 'bwr' }
  })
  const setDefaults = (patch: Partial<NewLabelDefaults>) => {
    const next = { ...defaults, ...patch }
    setDefaultsState(next)
    savePref('scan-defaults', { ...loadPref<object>('scan-defaults', {}), ...next })
  }
  const [unassigning, setUnassigning] = useState<string | null>(null)

  const assignTag = async (code: string) => {
    setError(null)
    try {
      const res = await scanBind.mutateAsync({
        product_id: product.id,
        tag_id: code,
        size: defaults.size,
        color_mode: defaults.colorMode,
      })
      toast.success(
        res.created ? t('New label {tag_id} registered and assigned', { tag_id: res.label.tag_id }) : res.message,
      )
      setTag('')
    } catch (err) {
      setError(getErrorMessage(err))
    }
  }

  const assignFree = async (labelId: string) => {
    setError(null)
    try {
      const res = await bind.mutateAsync({ id: labelId, data: { product_id: product.id, set_location: false } })
      toast.success(res.message)
    } catch (err) {
      setError(getErrorMessage(err))
    }
  }

  const doUnassign = async (label: Label) => {
    setUnassigning(label.id)
    try {
      await unbind.mutateAsync({ id: label.id })
      toast.success(t('Label {tag_id} unassigned', { tag_id: label.tag_id }), {
        description: t('It will show “Not assigned”.'),
      })
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setUnassigning(null)
    }
  }

  const labels = assigned.data?.items ?? []
  const busy = scanBind.isPending || bind.isPending

  return (
    <>
      <DialogHeader>
        <DialogTitle>{t('Labels for {name}', { name: product.name })}</DialogTitle>
        <DialogDescription>
          <span className="font-mono">{product.sku}</span> · {formatPrice(product.price, product.currency)}
        </DialogDescription>
      </DialogHeader>

      <section className="grid gap-4 rounded-lg border p-4">
        <div className="space-y-1">
          <h3 className="text-sm font-medium">{t('Assign a label')}</h3>
          <p className="text-xs text-muted-foreground">
            Scan the barcode on the back of the label (or type its tag ID). New labels are registered automatically; a
            label showing another product is moved here.
          </p>
        </div>
        <Field label={t('Label tag ID')} htmlFor="pl-tag" error={error ?? undefined}>
          <ScanInput
            id="pl-tag"
            value={tag}
            onChange={setTag}
            onScan={(v) => void assignTag(v)}
            placeholder={t('Scan or type tag ID, then Enter')}
            disabled={busy}
            autoFocus
            cameraTitle={t('Scan label')}
            aria-invalid={!!error}
          />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t('Size (if the label is new)')} htmlFor="pl-size">
            <Select value={defaults.size} onValueChange={(v) => setDefaults({ size: v })}>
              <SelectTrigger id="pl-size" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {LABEL_SIZES.map((s) => (
                  <SelectItem key={s} value={s}>
                    {s}"
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label={t('Colours (if the label is new)')} htmlFor="pl-color">
            <Select value={defaults.colorMode} onValueChange={(v) => setDefaults({ colorMode: v as ColorMode })}>
              <SelectTrigger id="pl-color" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(COLOR_MODE_LABELS) as ColorMode[]).map((c) => (
                  <SelectItem key={c} value={c}>
                    {t(COLOR_MODE_LABELS[c])}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        </div>
        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          <span className="h-px flex-1 bg-border" />
          or
          <span className="h-px flex-1 bg-border" />
        </div>
        <Field
          label={t('Pick a free label')}
          htmlFor="pl-free"
          hint={
            free.data && !free.data.items.length ? t('No free labels. Register labels on the Labels page.') : undefined
          }
        >
          <Select value="" onValueChange={(id) => void assignFree(id)} disabled={busy || !free.data?.items.length}>
            <SelectTrigger id="pl-free" className="w-full">
              <SelectValue placeholder={t('Choose one of {total} free label(s)', { total: free.data?.total ?? 0 })} />
            </SelectTrigger>
            <SelectContent>
              {free.data?.items.map((l) => (
                <SelectItem key={l.id} value={l.id}>
                  <span className="font-mono">{l.tag_id}</span>
                  <span className="text-muted-foreground">
                    {l.size}" · {t(COLOR_MODE_LABELS[l.color_mode])}
                    {l.rack && ` · ${formatLocation(l)}`}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      </section>

      <section className="grid gap-2">
        <h3 className="text-sm font-medium">
          Assigned labels {assigned.data && <span className="text-muted-foreground">({assigned.data.total})</span>}
        </h3>
        {assigned.isLoading ? (
          <div className="flex justify-center py-6">
            <Loader2Icon className="size-5 animate-spin text-muted-foreground" />
          </div>
        ) : !labels.length ? (
          <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed py-8 text-center text-sm text-muted-foreground">
            <TagIcon className="size-5" />
            {t('No label shows this product yet.')}
          </div>
        ) : (
          <ul className="divide-y rounded-lg border">
            {labels.map((l) => (
              <li key={l.id} className="flex items-center gap-3 px-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <div className="font-mono text-sm font-medium">{l.tag_id}</div>
                  <div className="truncate text-xs text-muted-foreground">
                    {l.size}" · {t(COLOR_MODE_LABELS[l.color_mode])}
                    {l.rack && ` · ${formatLocation(l)}`}
                    {l.station && ` · ${l.station.name}`}
                  </div>
                </div>
                <LabelStatusBadge status={l.status} />
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void doUnassign(l)}
                  disabled={unassigning === l.id}
                  aria-label={t('Unassign {tag}', { tag: l.tag_id })}
                >
                  {unassigning === l.id ? <Loader2Icon className="animate-spin" /> : <UnlinkIcon />}
                  Unassign
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}
