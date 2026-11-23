import { useCallback, useMemo, useState } from 'react'

/**
 * Row selection for the current page of a list. Ids that are no longer on the page
 * (page change, filter, deletion) drop out automatically.
 */
export function useSelection(pageIds: string[]) {
  const [picked, setPicked] = useState<ReadonlySet<string>>(() => new Set())

  const selected = useMemo(() => pageIds.filter((id) => picked.has(id)), [pageIds, picked])
  const allSelected = pageIds.length > 0 && selected.length === pageIds.length

  const toggle = useCallback((id: string, on?: boolean) => {
    setPicked((prev) => {
      const next = new Set(prev)
      if (on ?? !next.has(id)) next.add(id)
      else next.delete(id)
      return next
    })
  }, [])

  const toggleAll = useCallback(
    (on?: boolean) => setPicked((on ?? !allSelected) ? new Set(pageIds) : new Set()),
    [pageIds, allSelected],
  )
  const clear = useCallback(() => setPicked(new Set()), [])

  return {
    selected,
    count: selected.length,
    allSelected,
    someSelected: selected.length > 0 && !allSelected,
    isSelected: (id: string) => picked.has(id),
    toggle,
    toggleAll,
    clear,
  }
}

export type Selection = ReturnType<typeof useSelection>
