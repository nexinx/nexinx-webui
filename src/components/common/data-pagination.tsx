import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { formatNumber } from '@/lib/format'
import { t } from '@/i18n'

export function DataPagination({
  page,
  pages,
  total,
  pageSize,
  onPageChange,
  noun = 'items',
}: {
  page: number
  pages: number
  total: number
  pageSize: number
  onPageChange: (page: number) => void
  noun?: string
}) {
  if (total === 0) return null
  const from = (page - 1) * pageSize + 1
  const to = Math.min(page * pageSize, total)
  return (
    <div className="flex items-center justify-between gap-4 px-1 text-sm text-muted-foreground">
      <span>
        {t('Showing {from}–{to} of {total} {noun}', {
          from: formatNumber(from),
          to: formatNumber(to),
          total: formatNumber(total),
          noun: t(noun),
        })}
      </span>
      <div className="flex items-center gap-2">
        <span className="hidden sm:inline">{t('Page {page} of {pages}', { page, pages })}</span>
        <Button
          variant="outline"
          size="icon-sm"
          aria-label={t('Previous page')}
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronLeftIcon />
        </Button>
        <Button
          variant="outline"
          size="icon-sm"
          aria-label={t('Next page')}
          disabled={page >= pages}
          onClick={() => onPageChange(page + 1)}
        >
          <ChevronRightIcon />
        </Button>
      </div>
    </div>
  )
}
