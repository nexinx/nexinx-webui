import { UserPlusIcon, UsersIcon } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { ActiveBadge, RoleBadge } from '@/components/common/badges'
import { ConfirmDialog } from '@/components/common/confirm-dialog'
import { DataPagination } from '@/components/common/data-pagination'
import { EmptyState } from '@/components/common/empty-state'
import { PageHeader } from '@/components/common/page-header'
import { RowActions } from '@/components/common/row-actions'
import { SearchInput } from '@/components/common/search-input'
import { TableSkeleton } from '@/components/common/table-skeleton'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { usersApi } from '@/features/resources'
import { useAuth } from '@/hooks/use-auth'
import { useListState } from '@/hooks/use-list-state'
import { getErrorMessage } from '@/lib/api'
import { formatDate, initials, timeAgo } from '@/lib/format'
import { ROLE_LABELS } from '@/lib/permissions'
import type { User, UserRole } from '@/lib/types'

import { UserFormDialog } from './user-form-dialog'
import { t, tk } from '@/i18n'
import { BulkDeleteBar, SelectAllHead, SelectCell } from '@/components/common/bulk-delete'
import { useSelection } from '@/hooks/use-selection'
import { RefreshButton } from '@/components/common/refresh-button'

const PAGE_SIZE = 20
const FILTERS = ['role', 'active'] as const

export default function UsersPage() {
  const { user: me } = useAuth()
  const manage = true // admin-only page
  const { page, search, debouncedSearch, filters, setPage, setSearch, setFilter } = useListState(FILTERS)
  const { data, isLoading, isFetching } = usersApi.useList({
    page,
    page_size: PAGE_SIZE,
    search: debouncedSearch,
    role: filters.role,
    is_active: filters.active,
  })
  const del = usersApi.useDelete()
  const selection = useSelection(data?.items.map((x) => x.id) ?? [])

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<User | null>(null)
  const [deleting, setDeleting] = useState<User | null>(null)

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
            {(Object.keys(ROLE_LABELS) as UserRole[]).map((r) => (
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
          </SelectContent>
        </Select>
        <RefreshButton queryKey="users" />
      </div>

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
                <TableRow key={u.id}>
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
                    <ActiveBadge active={u.is_active} />
                  </TableCell>
                  <TableCell className="hidden text-muted-foreground md:table-cell">
                    {u.last_login_at ? timeAgo(u.last_login_at) : t('Never')}
                  </TableCell>
                  <TableCell className="hidden text-muted-foreground lg:table-cell">
                    {formatDate(u.created_at)}
                  </TableCell>
                  <TableCell>
                    <RowActions
                      label={u.full_name}
                      onEdit={() => {
                        setEditing(u)
                        setFormOpen(true)
                      }}
                      onDelete={u.id === me?.id ? undefined : () => setDeleting(u)}
                    />
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </Card>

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
