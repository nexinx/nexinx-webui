import { zodResolver } from '@hookform/resolvers/zod'
import { AlertCircleIcon, CheckIcon, Loader2Icon, MailCheckIcon } from 'lucide-react'
import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { z } from 'zod'

import { Field } from '@/components/common/field'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useAuth } from '@/hooks/use-auth'
import { getErrorMessage } from '@/lib/api'
import { cn } from '@/lib/utils'
import { passwordSchema } from '@/lib/validation'

import { AuthLayout } from './auth-layout'
import { PasswordInput } from './password-input'
import { t, tk } from '@/i18n'

const schema = z
  .object({
    full_name: z.string().trim().min(2, tk('Enter your full name')).max(120),
    email: z.email(tk('Enter a valid email address')),
    password: passwordSchema,
    confirm: z.string(),
  })
  .refine((d) => d.password === d.confirm, { path: ['confirm'], message: tk('Passwords do not match') })
type FormValues = z.infer<typeof schema>

const RULES = [
  { label: tk('At least 8 characters'), test: (v: string) => v.length >= 8 },
  { label: tk('Contains a letter'), test: (v: string) => /[A-Za-z]/.test(v) },
  { label: tk('Contains a number'), test: (v: string) => /\d/.test(v) },
]

export default function RegisterPage() {
  const { register: registerUser } = useAuth()
  const navigate = useNavigate()
  const [serverError, setServerError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { full_name: '', email: '', password: '', confirm: '' },
  })
  const password = useWatch({ control, name: 'password' })

  const onSubmit = handleSubmit(async ({ full_name, email, password }) => {
    setServerError(null)
    try {
      const user = await registerUser({ full_name, email, password })
      if (!user) {
        setDone(true) // waits for an administrator to approve the account
        return
      }
      toast.success(t('Welcome! As the first user you are the platform administrator.'))
      navigate('/dashboard', { replace: true })
    } catch (err) {
      setServerError(getErrorMessage(err))
    }
  })

  if (done)
    return (
      <AuthLayout
        title={t('Thanks for registering!')}
        subtitle={t('Please wait for an administrator to approve your account. You can sign in once it is approved.')}
      >
        <div className="flex justify-center">
          <span className="flex size-16 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600">
            <MailCheckIcon className="size-8" />
          </span>
        </div>
        <Button asChild size="lg" className="w-full">
          <Link to="/login">{t('Back to sign in')}</Link>
        </Button>
      </AuthLayout>
    )

  return (
    <AuthLayout title={t('Create your account')} subtitle={t('Start managing labels, areas and racks.')}>
      <form onSubmit={onSubmit} className="grid gap-4" noValidate>
        {serverError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
          >
            <AlertCircleIcon className="mt-0.5 size-4 shrink-0" />
            {serverError}
          </div>
        )}
        <Field label={t('Full name')} htmlFor="full_name" error={errors.full_name?.message}>
          <Input
            id="full_name"
            autoComplete="name"
            autoFocus
            placeholder={t('Jane Doe')}
            aria-invalid={!!errors.full_name}
            {...register('full_name')}
          />
        </Field>
        <Field label={t('Work email')} htmlFor="email" error={errors.email?.message}>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="you@company.com"
            aria-invalid={!!errors.email}
            {...register('email')}
          />
        </Field>
        <Field label={t('Password')} htmlFor="password" error={errors.password?.message}>
          <PasswordInput
            id="password"
            autoComplete="new-password"
            aria-invalid={!!errors.password}
            {...register('password')}
          />
        </Field>
        <ul className="grid gap-1 text-xs" aria-label={t('Password requirements')}>
          {RULES.map((r) => {
            const ok = r.test(password ?? '')
            return (
              <li
                key={r.label}
                className={cn('flex items-center gap-1.5', ok ? 'text-emerald-600' : 'text-muted-foreground')}
              >
                <CheckIcon className={cn('size-3.5', !ok && 'opacity-30')} />
                {t(r.label)}
              </li>
            )
          })}
        </ul>
        <Field label={t('Confirm password')} htmlFor="confirm" error={errors.confirm?.message}>
          <PasswordInput
            id="confirm"
            autoComplete="new-password"
            aria-invalid={!!errors.confirm}
            {...register('confirm')}
          />
        </Field>
        <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
          {isSubmitting && <Loader2Icon className="animate-spin" />}
          {t('Create account')}
        </Button>
      </form>
      <p className="text-center text-sm text-muted-foreground">
        {t('Already have an account?')}{' '}
        <Link to="/login" className="font-medium text-foreground underline-offset-4 hover:underline">
          {t('Sign in')}
        </Link>
      </p>
    </AuthLayout>
  )
}
