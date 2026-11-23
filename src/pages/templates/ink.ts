import type { ColorMode, InkColor } from '@/lib/types'
import { tk } from '@/i18n'

/** Approximate ePaper ink colours. */
export const INK: Record<InkColor, string> = {
  black: '#1a1a1a',
  white: '#ffffff',
  red: '#c62828',
  yellow: '#e8b400',
}
export const PAPER = '#f2f1ea'

export const COLOR_MODE_INKS: Record<ColorMode, InkColor[]> = {
  bw: ['black', 'white'],
  bwr: ['black', 'white', 'red'],
  bwy: ['black', 'white', 'yellow'],
}

export const COLOR_MODE_LABELS: Record<ColorMode, string> = {
  bw: tk('Black / White'),
  bwr: tk('Black / White / Red'),
  bwy: tk('Black / White / Yellow'),
}

/** Sample data substituted into `{placeholders}` for previews. */
/** Keep in sync with SAMPLE_CONTEXT in api/app/services/render.py. */
export const SAMPLE: Record<string, string> = {
  product_name: 'Organic Whole Milk 1L',
  price: '2.49',
  old_price: '2.99',
  currency: '€',
  price_full: '€2.49',
  unit: '1 L',
  unit_price: '€2.49 / L',
  sku: '400-1123',
  ean: '4006381333931',
  category: 'Dairy',
  origin: 'Germany',
  promo: 'SAVE 20%',
  url: 'https://example.com/p/4001123',
  description: 'Fresh pasteurised milk',
  tag_id: '4F00000F2EDE',
}

export const PLACEHOLDERS = Object.keys(SAMPLE)

export function fillPlaceholders(text: string): string {
  return text.replace(/\{(\w+)\}/g, (m, key: string) => SAMPLE[key] ?? m)
}
