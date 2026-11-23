import { useState } from 'react'

import { loadPref, savePref } from '@/lib/storage'

export type ViewMode = 'list' | 'grid'

/** List / grid preference for a page, remembered on this device. */
export function useViewMode(key: string, fallback: ViewMode = 'list') {
  const [mode, setMode] = useState<ViewMode>(() => loadPref<ViewMode>(`view:${key}`, fallback))
  const update = (next: ViewMode) => {
    setMode(next)
    savePref(`view:${key}`, next)
  }
  return [mode, update] as const
}
