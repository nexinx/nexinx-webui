import { Loader2Icon } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { Field } from '@/components/common/field'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useBindLabel, useRackOptions, useTemplateOptions } from '@/features/resources'
import { getErrorMessage } from '@/lib/api'
import type { Label, Product } from '@/lib/types'

import { ProductPicker } from './product-picker'
import { t } from '@/i18n'

const AUTO = 'auto'
const NONE = 'none'

/** Assign a product (and optionally template + rack slot) to a label. */
export function LabelBindDialog({
  open,
  onOpenChange,
  label,
  presetLocation,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  label: Label | null
  presetLocation?: { rackId: string; level: number; slot: number }
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        {label && (
          <BindForm key={label.id} label={label} presetLocation={presetLocation} onClose={() => onOpenChange(false)} />
        )}
      </DialogContent>
    </Dialog>
  )
}

function BindForm({
  label,
  presetLocation,
  onClose,
}: {
  label: Label
  presetLocation?: { rackId: string; level: number; slot: number }
  onClose: () => void
}) {
  const bind = useBindLabel()
  const racks = useRackOptions()
  const templates = useTemplateOptions()

  const [product, setProduct] = useState<Label['product'] | Product | null>(label.product)
  const [templateId, setTemplateId] = useState(label.template_id ?? AUTO)
  const [rackId, setRackId] = useState(presetLocation?.rackId ?? label.rack_id ?? NONE)
  const [level, setLevel] = useState(String(presetLocation?.level ?? label.level ?? ''))
  const [slot, setSlot] = useState(String(presetLocation?.slot ?? label.slot ?? ''))
  const [push, setPush] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const rack = racks.data?.find((r) => r.id === rackId)
  const fitting = templates.data?.filter((t) => t.size === label.size && t.is_active) ?? []

  const submit = async () => {
    if (!product) {
      setError(t('Choose a product'))
      return
    }
    try {
      const res = await bind.mutateAsync({
        id: label.id,
        data: {
          product_id: product.id,
          template_id: templateId === AUTO ? null : templateId,
          rack_id: rack ? rack.id : null,
          level: rack && level ? Number(level) : null,
          slot: rack && slot ? Number(slot) : null,
          set_location: true,
          push,
        },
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
        <DialogTitle>{t('Assign product')}</DialogTitle>
        <DialogDescription>
          Label <span className="font-mono">{label.tag_id}</span> · {label.size}" display
        </DialogDescription>
      </DialogHeader>
      <div className="grid gap-4">
        <Field label={t('Product')} htmlFor="bind-product">
          <ProductPicker id="bind-product" value={product} onChange={setProduct} invalid={!product && !!error} />
        </Field>

        <Field
          label={t('Template')}
          htmlFor="bind-template"
          hint={fitting.length ? undefined : t('No active template for {size}" displays yet', { size: label.size })}
        >
          <Select value={templateId} onValueChange={setTemplateId}>
            <SelectTrigger id="bind-template" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={AUTO}>{t('Automatic (rack default or newest for this size)')}</SelectItem>
              {fitting.map((t) => (
                <SelectItem key={t.id} value={t.id}>
                  {t.name} · {t.color_mode.toUpperCase()}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>

        <div className="grid gap-3 sm:grid-cols-3">
          <Field label={t('Rack')} htmlFor="bind-rack">
            <Select
              value={rackId}
              onValueChange={(v) => {
                setRackId(v)
                if (v === NONE) {
                  setLevel('')
                  setSlot('')
                }
              }}
            >
              <SelectTrigger id="bind-rack" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE}>{t('Not on a rack')}</SelectItem>
                {racks.data?.map((r) => (
                  <SelectItem key={r.id} value={r.id}>
                    {r.code} · {r.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label={`${t('Level')}${rack ? ` (1–${rack.levels})` : ''}`} htmlFor="bind-level">
            <Input
              id="bind-level"
              type="number"
              min={1}
              max={rack?.levels}
              value={level}
              onChange={(e) => setLevel(e.target.value)}
              disabled={!rack}
            />
          </Field>
          <Field label={`${t('Slot')}${rack ? ` (1–${rack.slots_per_level})` : ''}`} htmlFor="bind-slot">
            <Input
              id="bind-slot"
              type="number"
              min={1}
              max={rack?.slots_per_level}
              value={slot}
              onChange={(e) => setSlot(e.target.value)}
              disabled={!rack}
            />
          </Field>
        </div>

        <label className="flex items-center gap-2 text-sm">
          <Checkbox checked={push} onCheckedChange={(v) => setPush(v === true)} />
          {t('Send to the label now')}
        </label>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={bind.isPending}>
          Cancel
        </Button>
        <Button onClick={submit} disabled={bind.isPending}>
          {bind.isPending && <Loader2Icon className="animate-spin" />}
          Assign
        </Button>
      </DialogFooter>
    </>
  )
}
