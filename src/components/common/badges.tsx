import { Badge } from '@/components/ui/badge'
import { JOB_STATUS_LABELS, LABEL_STATUS_LABELS, STATUS_LABELS } from '@/lib/labels'
import { ROLE_LABELS } from '@/lib/permissions'
import type { JobStatus, LabelStatus, RackStatus, User, UserRole } from '@/lib/types'
import { cn } from '@/lib/utils'
import { t } from '@/i18n'

const STATUS_STYLES: Record<RackStatus, string> = {
  active: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
  maintenance: 'bg-amber-500/10 text-amber-700 dark:text-amber-400',
  offline: 'bg-zinc-500/10 text-zinc-600 dark:text-zinc-400',
}

export function RackStatusBadge({ status }: { status: RackStatus }) {
  return (
    <Badge variant="secondary" className={cn('gap-1.5 font-medium', STATUS_STYLES[status])}>
      <span className="size-1.5 rounded-full bg-current" aria-hidden />
      {t(STATUS_LABELS[status])}
    </Badge>
  )
}

const ROLE_STYLES: Record<UserRole, string> = {
  superadmin: 'bg-violet-500/10 text-violet-700 dark:text-violet-400',
  admin: 'bg-primary/10 text-primary',
  manager: 'bg-sky-500/10 text-sky-700 dark:text-sky-400',
  viewer: '',
}

export function RoleBadge({ role }: { role: UserRole }) {
  return (
    <Badge variant="secondary" className={ROLE_STYLES[role]}>
      {t(ROLE_LABELS[role])}
    </Badge>
  )
}

const LABEL_STYLES: Record<LabelStatus, string> = {
  unbound: 'bg-zinc-500/10 text-zinc-600 dark:text-zinc-400',
  pending: 'bg-sky-500/10 text-sky-700 dark:text-sky-400',
  synced: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
  failed: 'bg-red-500/10 text-red-700 dark:text-red-400',
}

export function LabelStatusBadge({ status }: { status: LabelStatus }) {
  return (
    <Badge variant="secondary" className={cn('gap-1.5 font-medium', LABEL_STYLES[status])}>
      <span className={cn('size-1.5 rounded-full bg-current', status === 'pending' && 'animate-pulse')} aria-hidden />
      {t(LABEL_STATUS_LABELS[status])}
    </Badge>
  )
}

const JOB_STYLES: Record<JobStatus, string> = {
  queued: 'bg-zinc-500/10 text-zinc-600 dark:text-zinc-400',
  sent: 'bg-sky-500/10 text-sky-700 dark:text-sky-400',
  success: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
  failed: 'bg-red-500/10 text-red-700 dark:text-red-400',
  cancelled: 'bg-zinc-500/10 text-zinc-500',
}

export function JobStatusBadge({ status }: { status: JobStatus }) {
  return (
    <Badge variant="secondary" className={cn('font-medium', JOB_STYLES[status])}>
      {t(JOB_STATUS_LABELS[status])}
    </Badge>
  )
}

export function OnlineBadge({ online, enabled = true }: { online: boolean; enabled?: boolean }) {
  if (!enabled)
    return (
      <Badge variant="outline" className="text-muted-foreground">
        Disabled
      </Badge>
    )
  // Online: solid dot with a "live" ripple. Offline: red, with a hollow dot, so it stands out in a list.
  return (
    <Badge
      variant="secondary"
      className={cn(
        'gap-1.5 rounded-full px-2.5 font-medium ring-1 ring-inset',
        online
          ? 'bg-emerald-500/10 text-emerald-700 ring-emerald-600/20 dark:text-emerald-400 dark:ring-emerald-400/30'
          : 'bg-red-500/10 text-red-700 ring-red-600/20 dark:text-red-400 dark:ring-red-400/30',
      )}
    >
      <span className="grid size-2 place-items-center" aria-hidden>
        {online && (
          <span className="size-2 rounded-full bg-current opacity-60 [grid-area:1/1] animate-ping motion-reduce:hidden" />
        )}
        <span
          className={cn(
            'size-2 rounded-full [grid-area:1/1]',
            online ? 'bg-current' : 'border-[1.5px] border-current',
          )}
        />
      </span>
      {online ? t('Online') : t('Offline')}
    </Badge>
  )
}

/** Account state for the users table: blocked and pending win over active/inactive. */
export function UserStateBadge({ user }: { user: User }) {
  if (user.locked_at)
    return (
      <Badge variant="secondary" className="bg-red-500/10 text-red-700 dark:text-red-400">
        {t('Blocked')}
      </Badge>
    )
  if (!user.is_approved)
    return (
      <Badge variant="secondary" className="bg-amber-500/10 text-amber-700 dark:text-amber-400">
        {t('Pending approval')}
      </Badge>
    )
  return <ActiveBadge active={user.is_active} />
}

export function ActiveBadge({ active }: { active: boolean }) {
  return active ? (
    <Badge variant="outline" className="text-emerald-700 dark:text-emerald-400">
      Active
    </Badge>
  ) : (
    <Badge variant="outline" className="text-muted-foreground">
      Inactive
    </Badge>
  )
}
