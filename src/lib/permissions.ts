import type { User, UserRole } from './types'

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Admin',
  manager: 'Manager',
  viewer: 'Viewer',
}

export const ROLE_DESCRIPTIONS: Record<UserRole, string> = {
  admin: 'Full access, including user management',
  manager: 'Create and edit areas, racks and templates',
  viewer: 'Read-only access',
}

export const canManage = (user: User | null | undefined) => user?.role === 'admin' || user?.role === 'manager'
export const isAdmin = (user: User | null | undefined) => user?.role === 'admin'
