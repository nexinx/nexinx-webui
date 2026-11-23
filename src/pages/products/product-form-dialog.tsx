import { zodResolver } from '@hookform/resolvers/zod'
import { CalendarClockIcon, Loader2Icon, PlusIcon, XIcon } from 'lucide-react'
import { useEffect } from 'react'
import { Controller, useFieldArray, useForm, useWatch } from 'react-hook-form'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { z } from 'zod'

import { Field } from '@/components/common/field'
import { ProductImagesField } from '@/components/common/product-images-field'
import { SchedulePicker } from '@/components/common/schedule-picker'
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
import { Textarea } from '@/components/ui/textarea'
import { productsApi, useProductCategories } from '@/features/resources'
import { getErrorMessage } from '@/lib/api'
import { formatDateTime } from '@/lib/format'
import type { Product } from '@/lib/types'
import { defaultSchedule, scheduleToIso } from '@/lib/schedule'
import { optionalText } from '@/lib/validation'
import { t, tk } from '@/i18n'

const money = z
  .string()
  .trim()
  .transform((v) => v.replace(',', '.'))
  .refine((v) => v === '' || /^\d{1,10}(\.\d{1,2})?$/.test(v), tk('Use a number like 2.49'))

const schema = z.object({
  sku: z.string().trim().min(1, tk('SKU is required')).max(64),
  name: z.string().trim().min(1, tk('Name is required')).max(200),
  price: money.refine((v) => v !== '', tk('Price is required')),
  old_price: money.transform((v) => (v === '' ? null : v)),
  currency: z
    .string()
    .trim()
    .regex(/^[A-Za-z]{3}$/, tk('3-letter code, e.g. EUR'))
    .transform((v) => v.toUpperCase()),
  barcode: optionalText(64),
  unit: optionalText(40),
  unit_price: optionalText(60),
  category: optionalText(80),
  origin: optionalText(80),
  promo: optionalText(80),
  url: optionalText(500),
  description: optionalText(2000),
  extra: z
    .array(
      z.object({
        key: z
          .string()
          .trim()
          .regex(/^[a-z][a-z0-9_]{0,39}$/, tk('lower_snake_case')),
        value: z.string().max(200),
      }),
    )
    .max(30),
  push: z.boolean(),
  images: z.array(z.string()).max(10),
  when: z.object({ mode: z.enum(['now', 'later']), at: z.string() }),
})
type FormInput = z.input<typeof schema>
type FormOutput = z.output<typeof schema>

export function ProductFormDialog({
  open,
  onOpenChange,
  product,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  product?: Product | null
}) {
  const create = productsApi.useCreate()
  const update = productsApi.useUpdate()
  const categories = useProductCategories()
  const editing = !!product

  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormInput, unknown, FormOutput>({ resolver: zodResolver(schema) })
  const extra = useFieldArray({ control, name: 'extra' })
  const whenMode = useWatch({ control, name: 'when.mode' })

  useEffect(() => {
    if (!open) return
    reset({
      sku: product?.sku ?? '',
      name: product?.name ?? '',
      price: product?.price ?? '',
      old_price: product?.old_price ?? '',
      currency: product?.currency ?? 'EUR',
      barcode: product?.barcode ?? '',
      unit: product?.unit ?? '',
      unit_price: product?.unit_price ?? '',
      category: product?.category ?? '',
      origin: product?.origin ?? '',
      promo: product?.promo ?? '',
      url: product?.url ?? '',
      description: product?.description ?? '',
      extra: Object.entries(product?.extra ?? {}).map(([key, value]) => ({ key, value: String(value) })),
      images: product?.images ?? [],
      push: true,
      when: defaultSchedule(),
    })
  }, [open, product, reset])

  const onSubmit = handleSubmit(async ({ extra: pairs, push, when, ...values }) => {
    const payload = { ...values, extra: Object.fromEntries(pairs.map((p) => [p.key, p.value])) }
    let applyAt: string | null = null
    try {
      applyAt = product ? scheduleToIso(when) : null
    } catch (err) {
      setError('when', { message: (err as Error).message })
      return
    }
    try {
      if (product && applyAt) {
        await update.mutateAsync({ id: product.id, data: { ...payload, apply_at: applyAt } })
        toast.success(t('Change scheduled for {applyAt}', { applyAt: formatDateTime(applyAt) }), {
          description: t('Labels keep showing the current values until then.'),
        })
      } else if (product) {
        await update.mutateAsync({ id: product.id, data: { ...payload, push } })
        toast.success(
          push && product.label_count
            ? t('Product saved; {label_count} label(s) updating', { label_count: product.label_count })
            : t('Product saved'),
        )
      } else {
        await create.mutateAsync(payload)
        toast.success(t('Product created'))
      }
      onOpenChange(false)
    } catch (err) {
      const msg = getErrorMessage(err)
      if (msg.toLowerCase().includes('sku')) setError('sku', { message: msg })
      else toast.error(msg)
    }
  })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{editing ? t('Edit product') : t('New product')}</DialogTitle>
          <DialogDescription>
            {editing
              ? "Changes to what labels show (name, price, promo…) update this product's labels."
              : t('Assign the product to labels afterwards from the product list or with Scan.')}
          </DialogDescription>
        </DialogHeader>
        <form id="product-form" onSubmit={onSubmit} className="grid gap-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label={t('Name')} htmlFor="p-name" error={errors.name?.message} className="sm:col-span-2">
              <Input id="p-name" aria-invalid={!!errors.name} {...register('name')} />
            </Field>
            <Field label={t('SKU')} htmlFor="p-sku" error={errors.sku?.message}>
              <Input id="p-sku" className="font-mono" aria-invalid={!!errors.sku} {...register('sku')} />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-4">
            <Field label={t('Price')} htmlFor="p-price" error={errors.price?.message}>
              <Input id="p-price" inputMode="decimal" aria-invalid={!!errors.price} {...register('price')} />
            </Field>
            <Field label={t('Regular price')} htmlFor="p-old" error={errors.old_price?.message}>
              <Input id="p-old" inputMode="decimal" {...register('old_price')} />
            </Field>
            <Field label={t('Currency')} htmlFor="p-cur" error={errors.currency?.message}>
              <Input id="p-cur" className="uppercase" maxLength={3} {...register('currency')} />
            </Field>
            <Field label={t('Barcode (EAN/UPC)')} htmlFor="p-barcode" error={errors.barcode?.message}>
              <Input id="p-barcode" className="font-mono" inputMode="numeric" {...register('barcode')} />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-4">
            <Field label={t('Unit')} htmlFor="p-unit">
              <Input id="p-unit" {...register('unit')} />
            </Field>
            <Field label={t('Unit price')} htmlFor="p-unitprice">
              <Input id="p-unitprice" {...register('unit_price')} />
            </Field>
            <Field label={t('Category')} htmlFor="p-cat">
              <Input id="p-cat" list="product-categories" {...register('category')} />
              <datalist id="product-categories">
                {categories.data?.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </Field>
            <Field label={t('Origin')} htmlFor="p-origin">
              <Input id="p-origin" {...register('origin')} />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label={t('Promo text')} htmlFor="p-promo">
              <Input id="p-promo" {...register('promo')} />
            </Field>
            <Field label={t('Link (for QR codes)')} htmlFor="p-url" className="sm:col-span-2">
              <Input id="p-url" type="url" placeholder="https://" {...register('url')} />
            </Field>
          </div>
          <Field label={t('Description')} htmlFor="p-desc" hint={t('Optional')}>
            <Textarea id="p-desc" rows={2} {...register('description')} />
          </Field>

          <Controller
            control={control}
            name="images"
            render={({ field }) => <ProductImagesField value={field.value} onChange={field.onChange} />}
          />

          <div className="grid gap-2">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">{t('Custom fields')}</span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => extra.append({ key: '', value: '' })}
                disabled={extra.fields.length >= 30}
              >
                <PlusIcon /> {t('Add field')}
              </Button>
            </div>

            {extra.fields.map((f, i) => (
              <div key={f.id} className="flex items-start gap-2">
                <div className="w-40">
                  <Input
                    placeholder="key"
                    className="font-mono"
                    aria-label={t('Field key')}
                    aria-invalid={!!errors.extra?.[i]?.key}
                    {...register(`extra.${i}.key`)}
                  />
                  {errors.extra?.[i]?.key && (
                    <p className="mt-1 text-xs text-destructive">{errors.extra[i]?.key?.message}</p>
                  )}
                </div>
                <Input placeholder="value" aria-label={t('Field value')} {...register(`extra.${i}.value`)} />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => extra.remove(i)}
                  aria-label={t('Remove field')}
                >
                  <XIcon />
                </Button>
              </div>
            ))}
          </div>

          {editing && (
            <div className="grid gap-3 rounded-lg border p-4">
              <div className="space-y-1">
                <p className="text-sm font-medium">{t('When should the changes go live?')}</p>
                <p className="text-xs text-muted-foreground">
                  {t(
                    'Choose “Schedule” for e.g. a new price from tomorrow morning. Until then the product and its {n} label(s) keep the current values.',
                    { n: product.label_count },
                  )}
                </p>
              </div>
              <Controller
                control={control}
                name="when"
                render={({ field }) => (
                  <SchedulePicker
                    id="p-when"
                    value={field.value}
                    onChange={field.onChange}
                    nowLabel={t('Now')}
                    laterLabel={t('Schedule')}
                    error={errors.when?.message}
                  />
                )}
              />
              {whenMode === 'now' && product.label_count > 0 && (
                <label className="flex items-center gap-2 text-sm">
                  <Controller
                    control={control}
                    name="push"
                    render={({ field }) => (
                      <Checkbox checked={field.value} onCheckedChange={(v) => field.onChange(v === true)} />
                    )}
                  />
                  {t('Update the {n} label(s) showing this product', { n: product.label_count })}
                </label>
              )}
              {product.pending_changes > 0 && product.next_change_at && (
                <p className="flex items-start gap-2 rounded-md bg-muted/60 p-2.5 text-xs text-muted-foreground">
                  <CalendarClockIcon className="mt-px size-4 shrink-0" />
                  <span>
                    {product.pending_changes} change(s) already scheduled, next on{' '}
                    {formatDateTime(product.next_change_at)}.{' '}
                    <Link to="/updates?tab=scheduled" className="underline underline-offset-4">
                      {t('View scheduled')}
                    </Link>
                  </span>
                </p>
              )}
            </div>
          )}
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" form="product-form" disabled={isSubmitting}>
            {isSubmitting && <Loader2Icon className="animate-spin" />}
            {!editing ? t('Create product') : whenMode === 'later' ? t('Schedule change') : t('Save changes')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
