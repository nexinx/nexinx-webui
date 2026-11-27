import { LockOpenIcon, UserCheckIcon, UserPlusIcon, UsersIcon } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { RoleBadge, UserStateBadge } from '@/components/common/badges'
import { ConfirmDialog } from '@/components/common/confirm-dialog'
import { DetailsDialog, stopRowClick } from '@/components/common/details-dialog'
import { DataPagination } from '@/components/common/data-pagination'
import { EmptyState } from '@/components/common/empty-state'
import { PageHeader } from '@/components/common/page-header'
import { RowActions } from '@/components/common/row-actions'
import { SearchInput } from '@/components/common/search-input'
import { TableSkeleton } from '@/components/common/table-skeleton'
import { ViewToggle } from '@/components/common/view-toggle'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useQueryClient } from '@tanstack/react-query'

import { usersApi } from '@/features/resources'
import { useAuth } from '@/hooks/use-auth'
import { useListState } from '@/hooks/use-list-state'
import { useViewMode } from '@/hooks/use-view-mode'
import { api, getErrorMessage } from '@/lib/api'
import { formatDate, formatDateTime, initials, timeAgo } from '@/lib/format'
import { ASSIGNABLE_ROLES, ROLE_DESCRIPTIONS, ROLE_LABELS, isSuperAdmin } from '@/lib/permissions'
import type { User, UserRole } from '@/lib/types'
import { cn } from '@/lib/utils'

import { UserFormDialog } from './user-form-dialog'
import { t, tk } from '@/i18n'
import { BulkDeleteBar, SelectAllHead, SelectCell } from '@/components/common/bulk-delete'
import { useSelection, type Selection } from '@/hooks/use-selection'
import { RefreshButton } from '@/components/common/refresh-button'

const PAGE_SIZE = 20
const FILTERS = ['role', 'active'] as const
const GRID = 'grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5'

export default function UsersPage() {
  const { user: me } = useAuth()
  const manage = true // admin-only page
  const { page, search, debouncedSearch, filters, setPage, setSearch, setFilter } = useListState(FILTERS)
  const { data, isLoading, isFetching } = usersApi.useList({
    page,
    page_size: PAGE_SIZE,
    search: debouncedSearch,
    role: filters.role,
    // One "status" filter: active/inactive map to is_active, pending/blocked to state.
    ...(filters.active === 'pending' || filters.active === 'blocked'
      ? { state: filters.active }
      : { is_active: filters.active }),
  })
  const del = usersApi.useDelete()
  const [view, setView] = useViewMode('users')
  const selection = useSelection(data?.items.map((x) => x.id) ?? [])

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<User | null>(null)
  const [deleting, setDeleting] = useState<User | null>(null)
  const [details, setDetails] = useState<User | null>(null)

  const qc = useQueryClient()
  const accountAction = async (u: User, action: 'approve' | 'unblock', done: string) => {
    try {
      await api.post(`/users/${u.id}/${action}`)
      await qc.invalidateQueries({ queryKey: ['users'] })
      toast.success(done)
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const approve = (u: User) => accountAction(u, 'approve', t('{name} can now sign in', { name: u.full_name }))
  const unblock = (u: User) => accountAction(u, 'unblock', t('{name} was unblocked', { name: u.full_name }))

  const actionsFor = (u: User) => (
    <RowActions
      label={u.full_name}
      onEdit={() => {
        setEditing(u)
        setFormOpen(true)
      }}
      onDelete={u.id === me?.id ? undefined : () => setDeleting(u)}
      extra={[
        ...(!u.is_approved ? [{ label: t('Approve'), icon: UserCheckIcon, onSelect: () => approve(u) }] : []),
        // Only the super admin may unblock an account.
        ...(u.locked_at && isSuperAdmin(me)
          ? [{ label: t('Unblock'), icon: LockOpenIcon, onSelect: () => unblock(u) }]
          : []),
      ]}
    />
  )

  const confirmDelete = async () => {
    if (!deleting) return
    try {
      await del.mutateAsync(deleting.id)
      toast.success(t('{full_name} was removed', { full_name: deleting.full_name }))
      setDeleting(null)
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('Users')}
        description={t('Manage who can access the platform and what they can do.')}
        actions={
          <Button
            onClick={() => {
              setEditing(null)
              setFormOpen(true)
            }}
          >
            <UserPlusIcon /> {t('Add user')}
          </Button>
        }
      />

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <SearchInput value={search} onChange={setSearch} placeholder={t('Search name or email…')} />
        <Select value={filters.role} onValueChange={(v) => setFilter('role', v)}>
          <SelectTrigger className="w-full sm:w-40" aria-label={t('Filter by role')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('All roles')}</SelectItem>
            {ASSIGNABLE_ROLES.map((r) => (
              <SelectItem key={r} value={r}>
                {t(ROLE_LABELS[r])}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={filters.active} onValueChange={(v) => setFilter('active', v)}>
          <SelectTrigger className="w-full sm:w-36" aria-label={t('Filter by status')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('Any status')}</SelectItem>
            <SelectItem value="true">{t('Active')}</SelectItem>
            <SelectItem value="false">{t('Inactive')}</SelectItem>
            <SelectItem value="pending">{t('Pending approval')}</SelectItem>
            <SelectItem value="blocked">{t('Blocked')}</SelectItem>
          </SelectContent>
        </Select>
        <RefreshButton queryKey="users" />
        <ViewToggle value={view} onChange={setView} className="sm:ml-auto" />
      </div>

      {view === 'grid' ? (
        isLoading ? (
          <div className={GRID}>
            {Array.from({ length: 8 }, (_, i) => (
              <Skeleton key={i} className="h-64 rounded-xl" />
            ))}
          </div>
        ) : !data?.items.length ? (
          <Card>
            <EmptyState icon={UsersIcon} title={t('No users found')} description={t('Try adjusting your filters.')} />
          </Card>
        ) : (
          <div className={cn(GRID, isFetching && 'opacity-70 transition-opacity')} aria-busy={isFetching}>
            {data.items.map((u) => (
              <UserCard
                key={u.id}
                user={u}
                isMe={u.id === me?.id}
                canUnblock={isSuperAdmin(me)}
                selection={selection}
                onOpen={() => setDetails(u)}
                onApprove={() => approve(u)}
                onUnblock={() => unblock(u)}
                actions={actionsFor(u)}
              />
            ))}
          </div>
        )
      ) : (
        <Card className="overflow-hidden py-0">
          <Table aria-busy={isFetching}>
            <TableHeader>
              <TableRow className="bg-muted/40">
                {manage && <SelectAllHead selection={selection} />}
                <TableHead className="pl-4">{t('User')}</TableHead>
                <TableHead>{t('Role')}</TableHead>
                <TableHead>{t('Status')}</TableHead>
                <TableHead className="hidden md:table-cell">{t('Last sign in')}</TableHead>
                <TableHead className="hidden lg:table-cell">{t('Joined')}</TableHead>
                <TableHead className="w-12" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableSkeleton cols={7} />
              ) : !data?.items.length ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={7}>
                    <EmptyState
                      icon={UsersIcon}
                      title={t('No users found')}
                      description={t('Try adjusting your filters.')}
                    />
                  </TableCell>
                </TableRow>
              ) : (
                data.items.map((u) => (
                  <TableRow key={u.id} className="cursor-pointer" onClick={() => setDetails(u)}>
                    {manage && <SelectCell selection={selection} id={u.id} label={u.full_name} />}
                    <TableCell className="pl-4">
                      <div className="flex items-center gap-3">
                        <Avatar className="size-8">
                          <AvatarFallback className="text-xs">{initials(u.full_name)}</AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 font-medium">
                            <span className="truncate">{u.full_name}</span>
                            {u.id === me?.id && (
                              <Badge variant="outline" className="text-[10px]">
                                You
                              </Badge>
                            )}
                          </div>
                          <div className="truncate text-xs text-muted-foreground">{u.email}</div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <RoleBadge role={u.role} />
                    </TableCell>
                    <TableCell>
                      <UserStateBadge user={u} />
                    </TableCell>
                    <TableCell className="hidden text-muted-foreground md:table-cell">
                      {u.last_login_at ? timeAgo(u.last_login_at) : t('Never')}
                    </TableCell>
                    <TableCell className="hidden text-muted-foreground lg:table-cell">
                      {formatDate(u.created_at)}
                    </TableCell>
                    <TableCell {...stopRowClick}>{actionsFor(u)}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </Card>
      )}

      {data && (
        <DataPagination
          page={data.page}
          pages={data.pages}
          total={data.total}
          pageSize={data.page_size}
          onPageChange={setPage}
          noun="users"
        />
      )}

      <DetailsDialog
        open={!!details}
        onOpenChange={(o) => !o && setDetails(null)}
        title={details?.full_name}
        description={details?.email}
        top={
          details && (
            <div className="flex flex-wrap gap-2">
              <RoleBadge role={details.role} />
              <UserStateBadge user={details} />
            </div>
          )
        }
        rows={
          details
            ? [
                [t('Access'), t(ROLE_DESCRIPTIONS[details.role])],
                [t('Last sign in'), details.last_login_at ? formatDateTime(details.last_login_at) : t('Never')],
                details.locked_at && [t('Blocked since'), formatDateTime(details.locked_at)],
                [t('Joined'), formatDateTime(details.created_at)],
                [t('Last updated'), formatDateTime(details.updated_at)],
              ]
            : []
        }
        onEdit={
          details
            ? () => {
                setEditing(details)
                setFormOpen(true)
              }
            : undefined
        }
      />
      <UserFormDialog open={formOpen} onOpenChange={setFormOpen} user={editing} />
      {manage && (
        <BulkDeleteBar
          selection={selection}
          path="/users/bulk-delete"
          noun={tk('users')}
          pageCount={data?.items.length ?? 0}
          invalidate={['users', 'activity']}
          description={t('Their accounts are deleted and they are signed out everywhere. Your own account is skipped.')}
          nameOf={(id) => data?.items.find((x) => x.id === id)?.full_name}
        />
      )}
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={t('Remove {name}?', { name: deleting?.full_name ?? '' })}
        description={t(
          t(
            'Their account is deleted and they are signed out everywhere. Consider deactivating instead to keep their history.',
          ),
        )}
        confirmLabel={t('Remove user')}
        onConfirm={confirmDelete}
        loading={del.isPending}
      />
    </div>
  )
}

const AVATAR_TINT: Record<UserRole, string> = {
  superadmin: 'bg-violet-500/15 text-violet-700 dark:text-violet-300',
  admin: 'bg-primary/15 text-primary',
  manager: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
  viewer: 'bg-muted text-muted-foreground',
}

/** User as a profile card; pending and blocked accounts are marked with a coloured top stripe. */
function UserCard({
  user: u,
  isMe,
  canUnblock,
  selection,
  onOpen,
  onApprove,
  onUnblock,
  actions,
}: {
  user: User
  isMe: boolean
  canUnblock: boolean
  selection: Selection
  onOpen: () => void
  onApprove: () => void
  onUnblock: () => void
  actions: React.ReactNode
}) {
  const selected = selection.isSelected(u.id)
  const stripe = u.locked_at ? 'bg-red-500' : !u.is_approved ? 'bg-amber-500' : null
  return (
    <Card
      className={cn(
        'relative cursor-pointer gap-3 overflow-hidden pt-5 pb-4 transition-shadow hover:shadow-md',
        selected && 'ring-2 ring-primary',
      )}
      onClick={onOpen}
    >
      {stripe && <span aria-hidden className={cn('absolute inset-x-0 top-0 h-1', stripe)} />}
      <div className="absolute top-3 right-3 flex items-center gap-1" {...stopRowClick}>
        {actions}
        {!isMe && (
          <Checkbox
            className="size-5 rounded-full"
            checked={selected}
            onCheckedChange={(v) => selection.toggle(u.id, v === true)}
            aria-label={t('Select {name}', { name: u.full_name })}
          />
        )}
      </div>

      <div className="flex flex-col items-center px-4 pt-3 text-center">
        <Avatar className="size-16">
          <AvatarFallback className={cn('text-lg font-semibold', AVATAR_TINT[u.role])}>
            {initials(u.full_name)}
          </AvatarFallback>
        </Avatar>
        <div className="mt-3 flex max-w-full items-center gap-1.5">
          <span className="truncate text-base font-semibold">{u.full_name}</span>
          {isMe && (
            <Badge variant="outline" className="shrink-0 text-[10px]">
              {t('You')}
            </Badge>
          )}
        </div>
        <div className="max-w-full truncate text-xs text-muted-foreground">{u.email}</div>
        <div className="mt-2.5 flex flex-wrap justify-center gap-1.5">
          <RoleBadge role={u.role} />
          <UserStateBadge user={u} />
        </div>
      </div>

      <div className="mt-auto grid grid-cols-2 gap-2 border-t px-4 pt-3 text-center text-xs">
        <div>
          <div className="text-muted-foreground">{t('Last sign in')}</div>
          <div className="font-medium">{u.last_login_at ? timeAgo(u.last_login_at) : t('Never')}</div>
        </div>
        <div>
          <div className="text-muted-foreground">{t('Joined')}</div>
          <div className="font-medium">{formatDate(u.created_at)}</div>
        </div>
      </div>

      {(!u.is_approved || (u.locked_at && canUnblock)) && (
        <div className="px-4" {...stopRowClick}>
          {!u.is_approved ? (
            <Button size="sm" className="w-full" onClick={onApprove}>
              <UserCheckIcon /> {t('Approve')}
            </Button>
          ) : (
            <Button size="sm" variant="outline" className="w-full" onClick={onUnblock}>
              <LockOpenIcon /> {t('Unblock')}
            </Button>
          )}
        </div>
      )}
    </Card>
  )
}
