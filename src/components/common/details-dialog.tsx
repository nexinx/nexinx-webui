import { PencilIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { t } from '@/i18n'

/** One "term: value" line; falsy entries are skipped so callers can write `cond && [...]`. */
export type DetailRow = [term: string, value: ReactNode] | false | '' | 0 | null | undefined

/** Read-only details of one record, opened by clicking a table row. */
export function DetailsDialog({
  open,
  onOpenChange,
  title,
  description,
  top,
  rows,
  children,
  onEdit,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: ReactNode
  description?: ReactNode
  /** Shown above the rows, e.g. badges or an image. */
  top?: ReactNode
  rows: DetailRow[]
  /** Extra sections below the rows. */
  children?: ReactNode
  /** Shows an Edit button that closes this dialog and opens the editor. */
  onEdit?: () => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        {top}
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2.5 text-sm">
          {rows.filter(Boolean).map((row) => {
            const [term, value] = row as [string, ReactNode]
            return (
              <div key={term} className="contents">
                <dt className="text-muted-foreground">{term}</dt>
                <dd className="min-w-0 break-words">{value ?? <span className="text-muted-foreground">—</span>}</dd>
              </div>
            )
          })}
        </dl>
        {children}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t('Close')}
          </Button>
          {onEdit && (
            <Button
              onClick={() => {
                onOpenChange(false)
                onEdit()
              }}
            >
              <PencilIcon /> {t('Edit')}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** Put on table cells that hold their own buttons/links so clicking them doesn't open the row's details. */
export const stopRowClick = { onClick: (e: { stopPropagation: () => void }) => e.stopPropagation() }
