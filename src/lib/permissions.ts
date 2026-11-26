import type { User, UserRole } from './types'
import { tk } from '@/i18n'

export const ROLE_LABELS: Record<UserRole, string> = {
  superadmin: tk('Super admin'),
  admin: tk('Admin'),
  manager: tk('Manager'),
  viewer: tk('Viewer'),
}

export const ROLE_DESCRIPTIONS: Record<UserRole, string> = {
  superadmin: tk('Full access, and the only one who can unblock accounts'),
  admin: tk('Full access, including user management'),
  manager: tk('Create and edit areas, racks and templates'),
  viewer: tk('Read-only access'),
}

/** Roles an admin can give; the single super admin is never assignable. */
export const ASSIGNABLE_ROLES: UserRole[] = ['admin', 'manager', 'viewer']

export const isSuperAdmin = (user: User | null | undefined) => user?.role === 'superadmin'
export const isAdmin = (user: User | null | undefined) => user?.role === 'admin' || isSuperAdmin(user)
export const canManage = (user: User | null | undefined) => isAdmin(user) || user?.role === 'manager'
