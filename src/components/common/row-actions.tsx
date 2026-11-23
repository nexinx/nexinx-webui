import { MoreHorizontalIcon, PencilIcon, Trash2Icon, type LucideIcon } from 'lucide-react'

import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { t } from '@/i18n'

export interface ExtraAction {
  label: string
  icon: LucideIcon
  onSelect: () => void
}

export function RowActions({
  label,
  onEdit,
  onDelete,
  extra = [],
}: {
  label: string
  onEdit?: () => void
  onDelete?: () => void
  extra?: ExtraAction[]
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={t('Actions for {name}', { name: label })}>
          <MoreHorizontalIcon />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-40">
        {onEdit && (
          <DropdownMenuItem onSelect={onEdit}>
            <PencilIcon /> {t('Edit')}
          </DropdownMenuItem>
        )}
        {extra.map((a) => (
          <DropdownMenuItem key={a.label} onSelect={a.onSelect}>
            <a.icon /> {t(a.label)}
          </DropdownMenuItem>
        ))}
        {onDelete && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={onDelete}>
              <Trash2Icon /> {t('Delete')}
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
