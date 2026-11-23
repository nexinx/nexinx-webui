import { zodResolver } from '@hookform/resolvers/zod'
import { AlertCircleIcon, Loader2Icon } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useLocation, useNavigate, type Location } from 'react-router-dom'
import { z } from 'zod'

import { Field } from '@/components/common/field'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useAuth } from '@/hooks/use-auth'
import { getErrorMessage } from '@/lib/api'

import { AuthLayout } from './auth-layout'
import { PasswordInput } from './password-input'
import { t, tk } from '@/i18n'

const schema = z.object({
  email: z.email(tk('Enter a valid email address')),
  password: z.string().min(1, tk('Password is required')),
})
type FormValues = z.infer<typeof schema>

export default function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [serverError, setServerError] = useState<string | null>(null)
  const from = (location.state as { from?: Location } | null)?.from?.pathname ?? '/dashboard'

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { email: '', password: '' } })

  const onSubmit = handleSubmit(async ({ email, password }) => {
    setServerError(null)
    try {
      await login(email, password)
      navigate(from, { replace: true })
    } catch (err) {
      setServerError(getErrorMessage(err))
    }
  })

  return (
    <AuthLayout title={t('Welcome back')} subtitle={t('Sign in to manage your ePaper displays.')}>
      <form onSubmit={onSubmit} className="grid gap-6" noValidate>
        {serverError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
          >
            <AlertCircleIcon className="mt-0.5 size-4 shrink-0" />
            {serverError}
          </div>
        )}
        <Field label={t('Email')} htmlFor="email" error={errors.email?.message}>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            autoFocus
            placeholder="you@company.com"
            aria-invalid={!!errors.email}
            {...register('email')}
          />
        </Field>
        <Field label={t('Password')} htmlFor="password" error={errors.password?.message}>
          <PasswordInput
            id="password"
            autoComplete="current-password"
            aria-invalid={!!errors.password}
            {...register('password')}
          />
        </Field>
        <Button type="submit" size="icon" className="mt-2 w-full" disabled={isSubmitting}>
          {isSubmitting && <Loader2Icon className="animate-spin" />}
          {t('Sign in')}
        </Button>
      </form>
      <p className="text-center text-sm text-muted-foreground">
        {t("Don't have an account?")}{' '}
        <Link to="/register" className="font-medium text-foreground underline-offset-4 hover:underline">
          {t('Create one')}
        </Link>
      </p>
    </AuthLayout>
  )
}
