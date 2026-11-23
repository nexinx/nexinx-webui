import type { User, UserRole } from './types'
import { tk } from '@/i18n'

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: tk('Admin'),
  manager: tk('Manager'),
  viewer: tk('Viewer'),
}

export const ROLE_DESCRIPTIONS: Record<UserRole, string> = {
  admin: tk('Full access, including user management'),
  manager: tk('Create and edit areas, racks and templates'),
  viewer: tk('Read-only access'),
}

export const canManage = (user: User | null | undefined) => user?.role === 'admin' || user?.role === 'manager'
export const isAdmin = (user: User | null | undefined) => user?.role === 'admin'
