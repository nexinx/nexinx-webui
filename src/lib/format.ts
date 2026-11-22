const dateFmt = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' })
const dateTimeFmt = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })
const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' })
const numFmt = new Intl.NumberFormat()

export const formatDate = (iso: string | null | undefined) => (iso ? dateFmt.format(new Date(iso)) : '—')
export const formatDateTime = (iso: string | null | undefined) => (iso ? dateTimeFmt.format(new Date(iso)) : '—')
export const formatNumber = (n: number) => numFmt.format(n)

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
    if (Math.abs(diff) >= secs) return rtf.format(Math.round(diff / secs), unit)
  }
  return 'just now'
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
    return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(Number(price))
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
