import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2Icon } from 'lucide-react'
import { useEffect } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'

import { Field } from '@/components/common/field'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { usersApi } from '@/features/resources'
import { useAuth } from '@/hooks/use-auth'
import { getErrorMessage } from '@/lib/api'
import { ASSIGNABLE_ROLES, ROLE_DESCRIPTIONS, ROLE_LABELS } from '@/lib/permissions'
import type { User, UserRole } from '@/lib/types'
import { passwordSchema } from '@/lib/validation'
import { PasswordInput } from '@/pages/auth/password-input'
import { t, tk } from '@/i18n'

const base = {
  full_name: z.string().trim().min(2, tk('Enter a full name')).max(120),
  email: z.email(tk('Enter a valid email address')),
  role: z.enum(['superadmin', 'admin', 'manager', 'viewer']),
  is_active: z.boolean(),
}
const createSchema = z.object({ ...base, password: passwordSchema })
// On edit the password is optional: blank keeps the current one.
const editSchema = z.object({ ...base, password: z.union([z.literal(''), passwordSchema]) })
type FormValues = z.infer<typeof createSchema>

export function UserFormDialog({
  open,
  onOpenChange,
  user,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  user?: User | null
}) {
  const { user: me } = useAuth()
  const create = usersApi.useCreate()
  const update = usersApi.useUpdate()
  const editing = !!user
  const isSelf = user?.id === me?.id

  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(editing ? editSchema : createSchema) })

  useEffect(() => {
    if (open) {
      reset({
        full_name: user?.full_name ?? '',
        email: user?.email ?? '',
        role: user?.role ?? 'viewer',
        is_active: user?.is_active ?? true,
        password: '',
      })
    }
  }, [open, user, reset])

  const onSubmit = handleSubmit(async (values) => {
    try {
      if (user) {
        await update.mutateAsync({
          id: user.id,
          data: {
            full_name: values.full_name,
            ...(isSelf ? {} : { role: values.role, is_active: values.is_active }),
            ...(values.password ? { password: values.password } : {}),
          },
        })
        toast.success(t('User updated'))
      } else {
        await create.mutateAsync(values)
        toast.success(t('User created'))
      }
      onOpenChange(false)
    } catch (err) {
      const msg = getErrorMessage(err)
      if (msg.toLowerCase().includes('email')) setError('email', { message: msg })
      else toast.error(msg)
    }
  })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{editing ? t('Edit user') : t('Create user')}</DialogTitle>
        </DialogHeader>
        <form id="user-form" onSubmit={onSubmit} className="grid gap-4" noValidate>
          <Field label={t('Full name')} htmlFor="user-name" error={errors.full_name?.message}>
            <Input id="user-name" aria-invalid={!!errors.full_name} {...register('full_name')} />
          </Field>
          <Field label={t('Email')} htmlFor="user-email" error={errors.email?.message}>
            <Input
              id="user-email"
              type="email"
              disabled={editing}
              aria-invalid={!!errors.email}
              {...register('email')}
            />
          </Field>
          <Field
            label={editing ? t('New password') : t('Password')}
            htmlFor="user-password"
            error={errors.password?.message}
            hint={editing ? t('Leave blank to keep the current password. Resetting signs the user out.') : undefined}
          >
            <PasswordInput id="user-password" autoComplete="new-password" {...register('password')} />
          </Field>
          <Field
            label={t('Role')}
            htmlFor="user-role"
            hint={isSelf ? t('You cannot change your own role.') : undefined}
          >
            <Controller
              control={control}
              name="role"
              render={({ field }) => (
                <Select value={field.value} onValueChange={(v) => field.onChange(v as UserRole)} disabled={isSelf}>
                  <SelectTrigger id="user-role" className="w-full min-w-0">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(isSelf ? [user!.role] : ASSIGNABLE_ROLES).map((r) => (
                      <SelectItem key={r} value={r}>
                        <span className="font-medium">{t(ROLE_LABELS[r])}</span>
                        <span className="text-muted-foreground">— {t(ROLE_DESCRIPTIONS[r])}</span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </Field>
          <Controller
            control={control}
            name="is_active"
            render={({ field }) => (
              <div className="flex items-center justify-between rounded-lg border p-3">
                <div>
                  <p className="text-sm font-medium">{t('Active')}</p>
                  <p className="text-xs text-muted-foreground">{t('Inactive users cannot sign in.')}</p>
                </div>
                <Switch
                  checked={field.value}
                  onCheckedChange={field.onChange}
                  disabled={isSelf}
                  aria-label={t('User active')}
                />
              </div>
            )}
          />
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" form="user-form" disabled={isSubmitting}>
            {isSubmitting && <Loader2Icon className="animate-spin" />}
            {editing ? t('Save changes') : t('Create user')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
