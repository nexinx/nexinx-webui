import { Loader2Icon } from 'lucide-react'
import { useRef, useState } from 'react'
import { toast } from 'sonner'

import { Field } from '@/components/common/field'
import { ScanInput } from '@/components/common/scan-input'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useScanBind } from '@/features/resources'
import { getErrorMessage } from '@/lib/api'
import { LABEL_SIZES } from '@/lib/labels'
import { loadPref } from '@/lib/storage'
import type { Rack } from '@/lib/types'
import { t } from '@/i18n'

/** Put a label into one rack slot: product code + label tag (scanned or typed). */
export function LabelPickerDialog({
  open,
  onOpenChange,
  rack,
  level,
  slot,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  rack: Rack
  level: number
  slot: number
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        {open && <PickerForm rack={rack} level={level} slot={slot} onClose={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  )
}

function PickerForm({ rack, level, slot, onClose }: { rack: Rack; level: number; slot: number; onClose: () => void }) {
  const scanBind = useScanBind()
  const [productCode, setProductCode] = useState('')
  const [tag, setTag] = useState('')
  const [size, setSize] = useState(() => loadPref<{ size: string }>('scan-defaults', { size: '2.9' }).size)
  const [error, setError] = useState<string | null>(null)
  const tagRef = useRef<HTMLInputElement>(null)

  const submit = async (tagValue = tag) => {
    if (!productCode.trim() || !tagValue.trim()) return setError(t('Scan both the product and the label'))
    try {
      const res = await scanBind.mutateAsync({
        product_code: productCode.trim(),
        tag_id: tagValue.trim(),
        size,
        rack_id: rack.id,
        level,
        slot,
      })
      toast.success(res.message)
      onClose()
    } catch (err) {
      setError(getErrorMessage(err))
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>{t('Place label at {code} · L{level} S{slot}', { code: rack.code, level, slot })}</DialogTitle>
        <DialogDescription>
          {t('Scan the product, then the label. New labels are registered automatically.')}
        </DialogDescription>
      </DialogHeader>
      <div className="grid gap-4">
        <Field label={t('Product barcode or SKU')} htmlFor="pick-product">
          <ScanInput
            id="pick-product"
            value={productCode}
            onChange={setProductCode}
            onScan={() => tagRef.current?.focus()}
            autoFocus
            placeholder={t('Scan product')}
          />
        </Field>
        <Field label={t('Label tag ID')} htmlFor="pick-tag">
          <ScanInput
            ref={tagRef}
            id="pick-tag"
            value={tag}
            onChange={setTag}
            onScan={(v) => void submit(v)}
            placeholder={t('Scan label')}
            disabled={scanBind.isPending}
          />
        </Field>
        <Field label={t('Size (if the label is new)')} htmlFor="pick-size">
          <Select value={size} onValueChange={setSize}>
            <SelectTrigger id="pick-size" className="w-full">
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
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={() => onClose()} disabled={scanBind.isPending}>
          Cancel
        </Button>
        <Button onClick={() => submit()} disabled={scanBind.isPending}>
          {scanBind.isPending && <Loader2Icon className="animate-spin" />}
          {t('Place label')}
        </Button>
      </DialogFooter>
    </>
  )
}
