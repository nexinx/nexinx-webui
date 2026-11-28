import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2Icon, RotateCcwIcon } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { z } from 'zod'

import { RoleBadge } from '@/components/common/badges'
import { Field } from '@/components/common/field'
import { PageHeader } from '@/components/common/page-header'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { useAuth } from '@/hooks/use-auth'
import { useNavOrder } from '@/hooks/use-nav-order'
import { api, getErrorMessage } from '@/lib/api'
import { formatDateTime } from '@/lib/format'
import { ROLE_DESCRIPTIONS } from '@/lib/permissions'
import type { User } from '@/lib/types'
import { passwordSchema } from '@/lib/validation'
import { PasswordInput } from '@/pages/auth/password-input'
import { LANGUAGES, t, tk, useI18n, type Lang } from '@/i18n'

const profileSchema = z.object({ full_name: z.string().trim().min(2, tk('Enter your full name')).max(120) })

const passwordFormSchema = z
  .object({
    current_password: z.string().min(1, tk('Enter your current password')),
    new_password: passwordSchema,
    confirm: z.string(),
  })
  .refine((d) => d.new_password === d.confirm, { path: ['confirm'], message: tk('Passwords do not match') })
  .refine((d) => d.new_password !== d.current_password, {
    path: ['new_password'],
    message: tk('Choose a different password'),
  })

export default function SettingsPage() {
  const { user } = useAuth()
  if (!user) return null
  return (
    <div className="space-y-6">
      <PageHeader title={t('Account settings')} description={t('Manage your profile and security.')} />
      <div className="grid max-w-3xl gap-6">
        <ProfileCard user={user} />
        <PasswordCard />
        <LanguageCard />
        <MenuCard />
      </div>
    </div>
  )
}

function ProfileCard({ user }: { user: User }) {
  const { setUser } = useAuth()
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<z.infer<typeof profileSchema>>({
    resolver: zodResolver(profileSchema),
    defaultValues: { full_name: user.full_name },
  })

  const onSubmit = handleSubmit(async (values) => {
    try {
      const { data } = await api.patch<User>('/auth/me', values)
      setUser(data)
      reset({ full_name: data.full_name })
      toast.success(t('Profile updated'))
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  })

  return (
    <Card>
      <form onSubmit={onSubmit} noValidate>
        <CardHeader>
          <CardTitle>{t('Profile')}</CardTitle>
          <CardDescription>{t('Your name is shown in the activity log.')}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 py-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t('Full name')} htmlFor="full_name" error={errors.full_name?.message}>
              <Input id="full_name" autoComplete="name" {...register('full_name')} />
            </Field>
            <Field label={t('Email')} htmlFor="email" hint={t('Contact an administrator to change your email.')}>
              <Input id="email" value={user.email} disabled readOnly />
            </Field>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <RoleBadge role={user.role} />
            <span>{t(ROLE_DESCRIPTIONS[user.role])}</span>
            <span className="ml-auto text-xs">
              {t('Last sign in: {when}', { when: formatDateTime(user.last_login_at) })}
            </span>
          </div>
        </CardContent>
        <CardFooter className="justify-end border-t">
          <Button type="submit" disabled={isSubmitting || !isDirty}>
            {isSubmitting && <Loader2Icon className="animate-spin" />}
            {t('Save profile')}
          </Button>
        </CardFooter>
      </form>
    </Card>
  )
}

function PasswordCard() {
  const { clearSession } = useAuth()
  const navigate = useNavigate()
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof passwordFormSchema>>({
    resolver: zodResolver(passwordFormSchema),
    defaultValues: { current_password: '', new_password: '', confirm: '' },
  })

  const onSubmit = handleSubmit(async ({ current_password, new_password }) => {
    try {
      await api.post('/auth/change-password', { current_password, new_password })
      // The API revokes every session, so sign in again with the new password.
      clearSession()
      toast.success(t('Password changed. Please sign in with your new password.'))
      navigate('/login', { replace: true })
    } catch (err) {
      const msg = getErrorMessage(err)
      if (msg.toLowerCase().includes('current')) setError('current_password', { message: msg })
      else toast.error(msg)
    }
  })

  return (
    <Card>
      <form onSubmit={onSubmit} noValidate>
        <CardHeader>
          <CardTitle>{t('Password')}</CardTitle>
          <CardDescription>{t('Changing your password signs you out on all devices.')}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 py-6">
          <Field label={t('Current password')} htmlFor="current_password" error={errors.current_password?.message}>
            <PasswordInput id="current_password" autoComplete="current-password" {...register('current_password')} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label={t('New password')}
              htmlFor="new_password"
              error={errors.new_password?.message}
              hint={t('8+ characters with a letter and a number.')}
            >
              <PasswordInput id="new_password" autoComplete="new-password" {...register('new_password')} />
            </Field>
            <Field label={t('Confirm new password')} htmlFor="confirm" error={errors.confirm?.message}>
              <PasswordInput id="confirm" autoComplete="new-password" {...register('confirm')} />
            </Field>
          </div>
        </CardContent>
        <CardFooter className="justify-end border-t">
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting && <Loader2Icon className="animate-spin" />}
            {t('Change password')}
          </Button>
        </CardFooter>
      </form>
    </Card>
  )
}

function LanguageCard() {
  const { lang, setLang } = useI18n()
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('Language')}</CardTitle>
        <CardDescription>{t('The language of the app on this device.')}</CardDescription>
      </CardHeader>
      <CardContent className="pb-6">
        <Field label={t('Language')} htmlFor="language">
          <Select value={lang} onValueChange={(v) => void setLang(v as Lang)}>
            <SelectTrigger id="language" className="w-full sm:w-64">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {LANGUAGES.map((l) => (
                <SelectItem key={l.code} value={l.code}>
                  {l.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      </CardContent>
    </Card>
  )
}

function MenuCard() {
  const nav = useNavOrder()
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('Menu')}</CardTitle>
        <CardDescription>
          {t(
            'Drag the items in the left menu to change their order (or use Alt+Up / Alt+Down). The order is saved in this browser.',
          )}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex items-center justify-between gap-4 rounded-lg border p-3">
          <div className="min-w-0">
            <Label htmlFor="nav-reorder" className="text-sm font-medium">
              {t('Rearrange menu')}
            </Label>
            <p className="text-xs text-muted-foreground">
              {nav.canReorder
                ? t('On: drag items in the left menu to move them.')
                : t('Off: the menu order is locked.')}
            </p>
          </div>
          <Switch id="nav-reorder" checked={nav.canReorder} onCheckedChange={nav.setCanReorder} />
        </div>
      </CardContent>
      <CardFooter className="justify-end border-t">
        <Button
          variant="outline"
          onClick={() => {
            nav.reset()
            toast.success(t('Menu order reset'))
          }}
          disabled={!nav.customized}
        >
          <RotateCcwIcon /> {t('Reset menu order')}
        </Button>
      </CardFooter>
    </Card>
  )
}
