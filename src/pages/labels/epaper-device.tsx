import { useQuery } from '@tanstack/react-query'
import { ImageOffIcon } from 'lucide-react'

import { t } from '@/i18n'
import { api } from '@/lib/api'
import type { Label, LabelStatus } from '@/lib/types'
import { cn } from '@/lib/utils'

/**
 * The rendered label image, exactly as it is sent to the display. Cached per label version
 * (updated_at) and kept under the "labels" key so the page's refresh button renders it again.
 */
function useLabelPreview(label: Label) {
  return useQuery({
    queryKey: ['labels', 'preview', label.id, label.updated_at],
    queryFn: async () =>
      URL.createObjectURL((await api.get<Blob>(`/labels/${label.id}/preview.png`, { responseType: 'blob' })).data),
    staleTime: Infinity,
    gcTime: 5 * 60_000,
    retry: false,
  })
}

const LED: Record<LabelStatus, string> = {
  synced: 'bg-emerald-500 shadow-[0_0_4px_1px] shadow-emerald-400/70',
  pending: 'animate-pulse bg-amber-400 shadow-[0_0_4px_1px] shadow-amber-300/70',
  failed: 'bg-red-500 shadow-[0_0_4px_1px] shadow-red-400/70',
  unbound: 'bg-zinc-400',
}

/** A label drawn as the physical ePaper device: plastic housing, paper-like screen, status LED. */
export function EpaperDevice({ label, className }: { label: Label; className?: string }) {
  const preview = useLabelPreview(label)
  return (
    <div
      className={cn(
        'relative inline-flex max-w-full flex-col rounded-[14px] bg-gradient-to-b from-zinc-50 to-zinc-200 p-2 pb-4',
        'shadow-[0_1px_2px_rgba(0,0,0,.15),0_4px_12px_rgba(0,0,0,.12)] ring-1 ring-black/10',
        'dark:from-zinc-600 dark:to-zinc-700 dark:ring-white/10',
        className,
      )}
    >
      <div className="overflow-hidden rounded-[3px] bg-[#f2f0ea] shadow-[inset_0_1px_3px_rgba(0,0,0,.25)] ring-1 ring-black/20">
        {preview.data ? (
          <img
            src={preview.data}
            alt={t('What label {tag_id} shows', { tag_id: label.tag_id })}
            className="block max-h-24 max-w-full mix-blend-multiply"
            draggable={false}
          />
        ) : (
          <div className="flex aspect-[296/128] w-44 max-w-full items-center justify-center text-zinc-400">
            {preview.isLoading ? (
              <div className="size-full animate-pulse bg-zinc-300/40" />
            ) : (
              <span className="flex flex-col items-center gap-1 px-2 text-center text-[11px]">
                <ImageOffIcon className="size-4" />
                {t('Preview not available')}
              </span>
            )}
          </div>
        )}
      </div>
      <span className={cn('absolute right-3 bottom-[5px] size-1.5 rounded-full', LED[label.status])} aria-hidden />
    </div>
  )
}
