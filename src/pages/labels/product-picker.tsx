import { CheckIcon, Loader2Icon, SearchIcon } from 'lucide-react'
import { useState } from 'react'

import { Input } from '@/components/ui/input'
import { productsApi } from '@/features/resources'
import { useDebounce } from '@/hooks/use-debounce'
import { formatPrice } from '@/lib/format'
import type { Product } from '@/lib/types'
import { cn } from '@/lib/utils'
import { t } from '@/i18n'

/** Search-as-you-type product list (name, SKU or barcode). */
export function ProductPicker({
  id,
  value,
  onChange,
  invalid,
}: {
  id?: string
  value: Pick<Product, 'id' | 'name' | 'sku' | 'price' | 'currency'> | null
  onChange: (p: Product) => void
  invalid?: boolean
}) {
  const [search, setSearch] = useState('')
  const debounced = useDebounce(search, 250)
  const { data, isFetching } = productsApi.useList({ search: debounced, page_size: 8 })

  return (
    <div className={cn('rounded-lg border', invalid && 'border-destructive')}>
      <div className="relative border-b">
        <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          id={id}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('Search name, SKU or barcode…')}
          className="border-0 pl-9 shadow-none focus-visible:ring-0"
          autoComplete="off"
        />
        {isFetching && (
          <Loader2Icon className="absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />
        )}
      </div>
      <ul className="max-h-56 overflow-y-auto p-1" role="listbox" aria-label={t('Products')}>
        {data?.items.map((p) => {
          const selected = value?.id === p.id
          return (
            <li key={p.id}>
              <button
                type="button"
                role="option"
                aria-selected={selected}
                onClick={() => onChange(p)}
                className={cn(
                  'flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-accent',
                  selected && 'bg-accent',
                )}
              >
                <CheckIcon className={cn('size-4 shrink-0', selected ? 'opacity-100' : 'opacity-0')} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{p.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {p.sku}
                    {p.barcode && ` · ${p.barcode}`}
                  </span>
                </span>
                <span className="shrink-0 tabular-nums">{formatPrice(p.price, p.currency)}</span>
              </button>
            </li>
          )
        })}
        {data && !data.items.length && (
          <li className="px-2 py-6 text-center text-sm text-muted-foreground">{t('No products found')}</li>
        )}
      </ul>
      {value && !data?.items.some((p) => p.id === value.id) && (
        <div className="border-t px-3 py-2 text-sm">
          Selected: <span className="font-medium">{value.name}</span> ({value.sku})
        </div>
      )}
    </div>
  )
}
