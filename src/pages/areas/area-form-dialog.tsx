import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2Icon } from 'lucide-react'
import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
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
import { Textarea } from '@/components/ui/textarea'
import { areasApi } from '@/features/resources'
import { getErrorMessage } from '@/lib/api'
import type { Area } from '@/lib/types'
import { codeSchema, optionalText } from '@/lib/validation'
import { t, tk } from '@/i18n'

const schema = z.object({
  name: z.string().trim().min(1, tk('Name is required')).max(120),
  code: codeSchema,
  location: optionalText(255),
  description: optionalText(2000),
})
type FormInput = z.input<typeof schema>
type FormOutput = z.output<typeof schema>

export function AreaFormDialog({
  open,
  onOpenChange,
  area,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  area?: Area | null
}) {
  const create = areasApi.useCreate()
  const update = areasApi.useUpdate()
  const editing = !!area

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormInput, unknown, FormOutput>({ resolver: zodResolver(schema) })

  useEffect(() => {
    if (open) {
      reset({
        name: area?.name ?? '',
        code: area?.code ?? '',
        location: area?.location ?? '',
        description: area?.description ?? '',
      })
    }
  }, [open, area, reset])

  const onSubmit = handleSubmit(async (values) => {
    try {
      if (area) {
        await update.mutateAsync({ id: area.id, data: values })
        toast.success(t('Area updated'))
      } else {
        await create.mutateAsync(values)
        toast.success(t('Area created'))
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
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{editing ? t('Edit area') : t('New area')}</DialogTitle>
          <DialogDescription>
            {t('Areas group racks by physical location, like a store zone or aisle.')}
          </DialogDescription>
        </DialogHeader>
        <form id="area-form" onSubmit={onSubmit} className="grid gap-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label={t('Name')} htmlFor="area-name" error={errors.name?.message} className="sm:col-span-2">
              <Input
                id="area-name"
                placeholder={t('Fresh produce')}
                aria-invalid={!!errors.name}
                {...register('name')}
              />
            </Field>
            <Field label={t('Code')} htmlFor="area-code" error={errors.code?.message}>
              <Input
                id="area-code"
                placeholder={t('FRS')}
                className="uppercase"
                aria-invalid={!!errors.code}
                {...register('code')}
              />
            </Field>
          </div>
          <Field label={t('Location')} htmlFor="area-location" error={errors.location?.message} hint={t('Optional')}>
            <Input id="area-location" placeholder={t('Ground floor, north wing')} {...register('location')} />
          </Field>
          <Field
            label={t('Description')}
            htmlFor="area-description"
            error={errors.description?.message}
            hint={t('Optional')}
          >
            <Textarea id="area-description" rows={3} {...register('description')} />
          </Field>
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" form="area-form" disabled={isSubmitting}>
            {isSubmitting && <Loader2Icon className="animate-spin" />}
            {editing ? t('Save changes') : t('Create area')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
