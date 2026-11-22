import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2Icon } from 'lucide-react'
import { useEffect } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'

import { Field } from '@/components/common/field'
import { Button } from '@/components/ui/button'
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
import { Textarea } from '@/components/ui/textarea'
import { racksApi, useOptions } from '@/features/resources'
import { getErrorMessage } from '@/lib/api'
import { formatNumber } from '@/lib/format'
import { STATUS_LABELS } from '@/lib/labels'
import type { Rack, RackStatus } from '@/lib/types'
import { codeSchema, optionalText } from '@/lib/validation'

const NONE = 'none'

const schema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(120),
  code: codeSchema,
  area_id: z.string().min(1, 'Select an area'),
  default_template_id: z.string(),
  levels: z.coerce.number<string | number>().int('Whole number').min(1, 'Min 1').max(50, 'Max 50'),
  slots_per_level: z.coerce.number<string | number>().int('Whole number').min(1, 'Min 1').max(200, 'Max 200'),
  status: z.enum(['active', 'maintenance', 'offline']),
  description: optionalText(2000),
})
type FormInput = z.input<typeof schema>
type FormOutput = z.output<typeof schema>

export function RackFormDialog({
  open,
  onOpenChange,
  rack,
  defaultAreaId,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  rack?: Rack | null
  defaultAreaId?: string
}) {
  const create = racksApi.useCreate()
  const update = racksApi.useUpdate()
  const areas = useOptions('areas')
  const templates = useOptions('templates')
  const editing = !!rack

  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormInput, unknown, FormOutput>({ resolver: zodResolver(schema) })

  useEffect(() => {
    if (open) {
      reset({
        name: rack?.name ?? '',
        code: rack?.code ?? '',
        area_id: rack?.area_id ?? defaultAreaId ?? '',
        default_template_id: rack?.default_template_id ?? NONE,
        levels: rack?.levels ?? 4,
        slots_per_level: rack?.slots_per_level ?? 10,
        status: rack?.status ?? 'active',
        description: rack?.description ?? '',
      })
    }
  }, [open, rack, defaultAreaId, reset])

  const [levels, slots] = useWatch({ control, name: ['levels', 'slots_per_level'] })
  const capacity = (Number(levels) || 0) * (Number(slots) || 0)

  const onSubmit = handleSubmit(async (values) => {
    const payload = {
      ...values,
      default_template_id: values.default_template_id === NONE ? null : values.default_template_id,
    }
    try {
      if (rack) {
        await update.mutateAsync({ id: rack.id, data: payload })
        toast.success('Rack updated')
      } else {
        await create.mutateAsync(payload)
        toast.success('Rack created')
      }
      onOpenChange(false)
    } catch (err) {
      const msg = getErrorMessage(err)
      if (msg.toLowerCase().includes('code')) setError('code', { message: msg })
      else toast.error(msg)
    }
  })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{editing ? 'Edit rack' : 'New rack'}</DialogTitle>
          <DialogDescription>A rack is a shelf unit; each slot holds one ePaper label.</DialogDescription>
        </DialogHeader>
        <form id="rack-form" onSubmit={onSubmit} className="grid gap-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Name" htmlFor="rack-name" error={errors.name?.message} className="sm:col-span-2">
              <Input id="rack-name" placeholder="Dairy rack 1" aria-invalid={!!errors.name} {...register('name')} />
            </Field>
            <Field label="Code" htmlFor="rack-code" error={errors.code?.message}>
              <Input
                id="rack-code"
                placeholder="DRY-01"
                className="uppercase"
                aria-invalid={!!errors.code}
                {...register('code')}
              />
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Area" htmlFor="rack-area" error={errors.area_id?.message}>
              <Controller
                control={control}
                name="area_id"
                render={({ field }) => (
                  <Select value={field.value || undefined} onValueChange={field.onChange}>
                    <SelectTrigger id="rack-area" className="w-full" aria-invalid={!!errors.area_id}>
                      <SelectValue placeholder={areas.isLoading ? 'Loading…' : 'Select an area'} />
                    </SelectTrigger>
                    <SelectContent>
                      {areas.data?.map((a) => (
                        <SelectItem key={a.id} value={a.id}>
                          {a.name}
                        </SelectItem>
                      ))}
                      {areas.data?.length === 0 && (
                        <div className="px-2 py-1.5 text-sm text-muted-foreground">Create an area first</div>
                      )}
                    </SelectContent>
                  </Select>
                )}
              />
            </Field>
            <Field label="Default template" htmlFor="rack-template">
              <Controller
                control={control}
                name="default_template_id"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="rack-template" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NONE}>No default template</SelectItem>
                      {templates.data?.map((t) => (
                        <SelectItem key={t.id} value={t.id}>
                          {t.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Levels" htmlFor="rack-levels" error={errors.levels?.message}>
              <Input id="rack-levels" type="number" min={1} max={50} inputMode="numeric" {...register('levels')} />
            </Field>
            <Field label="Slots per level" htmlFor="rack-slots" error={errors.slots_per_level?.message}>
              <Input
                id="rack-slots"
                type="number"
                min={1}
                max={200}
                inputMode="numeric"
                {...register('slots_per_level')}
              />
            </Field>
            <Field label="Status" htmlFor="rack-status">
              <Controller
                control={control}
                name="status"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={(v) => field.onChange(v as RackStatus)}>
                    <SelectTrigger id="rack-status" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {(Object.keys(STATUS_LABELS) as RackStatus[]).map((s) => (
                        <SelectItem key={s} value={s}>
                          {STATUS_LABELS[s]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </Field>
          </div>
          <p className="-mt-2 text-xs text-muted-foreground">
            Capacity: <span className="font-medium text-foreground">{formatNumber(capacity)}</span> label slots
          </p>

          <Field label="Description" htmlFor="rack-description" error={errors.description?.message} hint="Optional">
            <Textarea id="rack-description" rows={2} {...register('description')} />
          </Field>
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" form="rack-form" disabled={isSubmitting}>
            {isSubmitting && <Loader2Icon className="animate-spin" />}
            {editing ? 'Save changes' : 'Create rack'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
