import { Navigate, Outlet, useLocation } from 'react-router-dom'

import { useAuth } from '@/hooks/use-auth'
import type { UserRole } from '@/lib/types'

import { PageLoader } from './page-loader'

/** Only signed-in users. Remembers where they wanted to go. */
export function RequireAuth() {
  const { status } = useAuth()
  const location = useLocation()
  if (status === 'loading') return <PageLoader fullScreen />
  if (status === 'anonymous') return <Navigate to="/login" replace state={{ from: location }} />
  return <Outlet />
}

/** Only signed-out users (login / register). */
export function GuestOnly() {
  const { status } = useAuth()
  if (status === 'loading') return <PageLoader fullScreen />
  if (status === 'authenticated') return <Navigate to="/dashboard" replace />
  return <Outlet />
}

export function RequireRole({ roles }: { roles: UserRole[] }) {
  const { user } = useAuth()
  if (!user || !roles.includes(user.role)) return <Navigate to="/dashboard" replace />
  return <Outlet />
}
