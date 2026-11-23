import { getLocale } from '@/i18n'

// Formatters follow the selected app language; they are cached per locale.
const cache = new Map<string, Intl.DateTimeFormat | Intl.RelativeTimeFormat | Intl.NumberFormat>()

function fmt<T extends Intl.DateTimeFormat | Intl.RelativeTimeFormat | Intl.NumberFormat>(
  kind: string,
  make: (locale: string | undefined) => T,
): T {
  const locale = getLocale()
  const key = `${kind}|${locale ?? ''}`
  let f = cache.get(key) as T | undefined
  if (!f) {
    f = make(locale)
    cache.set(key, f)
  }
  return f
}

const dateFmt = () => fmt('date', (l) => new Intl.DateTimeFormat(l, { dateStyle: 'medium' }))
const dateTimeFmt = () =>
  fmt('datetime', (l) => new Intl.DateTimeFormat(l, { dateStyle: 'medium', timeStyle: 'short' }))
const rtf = () => fmt('relative', (l) => new Intl.RelativeTimeFormat(l, { numeric: 'auto' }))
const numFmt = () => fmt('number', (l) => new Intl.NumberFormat(l))

export const formatDate = (iso: string | null | undefined) => (iso ? dateFmt().format(new Date(iso)) : '—')
export const formatDateTime = (iso: string | null | undefined) => (iso ? dateTimeFmt().format(new Date(iso)) : '—')
export const formatNumber = (n: number) => numFmt().format(n)

export function timeAgo(iso: string): string {
  const diff = (new Date(iso).getTime() - Date.now()) / 1000
  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ['year', 31_536_000],
    ['month', 2_592_000],
    ['day', 86_400],
    ['hour', 3_600],
    ['minute', 60],
  ]
  for (const [unit, secs] of units) {
    if (Math.abs(diff) >= secs) return rtf().format(Math.round(diff / secs), unit)
  }
  return rtf().format(0, 'second')
}

export function initials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]!.toUpperCase())
      .join('') || '?'
  )
}

export function formatPrice(price: string | number | null | undefined, currency = 'EUR'): string {
  if (price === null || price === undefined || price === '') return '—'
  try {
    return fmt(`price-${currency}`, (l) => new Intl.NumberFormat(l, { style: 'currency', currency })).format(
      Number(price),
    )
  } catch {
    return `${Number(price).toFixed(2)} ${currency}`
  }
}

export function formatLocation(label: {
  rack: { code: string } | null
  level: number | null
  slot: number | null
}): string {
  if (!label.rack) return '—'
  if (label.level && label.slot) return `${label.rack.code} · L${label.level} S${label.slot}`
  return label.rack.code
}
