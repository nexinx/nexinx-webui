import { useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'

import { useDebounce } from './use-debounce'

/**
 * Keeps list filters (page, search, arbitrary filters) in the URL so views are
 * shareable and survive reloads / back navigation.
 */
export function useListState<F extends string>(filterKeys: readonly F[] = []) {
  const [params, setParams] = useSearchParams()
  const page = Math.max(1, Number(params.get('page')) || 1)
  const search = params.get('q') ?? ''
  const debouncedSearch = useDebounce(search, 300)

  const filters = Object.fromEntries(filterKeys.map((k) => [k, params.get(k) ?? 'all'])) as Record<F, string>

  const update = useCallback(
    (patch: Record<string, string | number | null>, resetPage = true) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          for (const [k, v] of Object.entries(patch)) {
            if (v === null || v === '' || v === 'all' || (k === 'page' && v === 1)) next.delete(k)
            else next.set(k, String(v))
          }
          if (resetPage && !('page' in patch)) next.delete('page')
          return next
        },
        { replace: true },
      )
    },
    [setParams],
  )

  return {
    page,
    search,
    debouncedSearch,
    filters,
    setPage: (p: number) => update({ page: p }, false),
    setSearch: (q: string) => update({ q }),
    setFilter: (key: F, value: string) => update({ [key]: value }),
  }
}
