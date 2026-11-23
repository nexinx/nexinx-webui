import type { ColorMode, ElementType, InkColor, Orientation, TemplateElement } from '@/lib/types'

import { COLOR_MODE_INKS } from './ink'
import { tk } from '@/i18n'

/** Mirrors DISPLAY_SIZES on the API (landscape native resolution). */
export const DISPLAY_SIZES: Record<string, [number, number]> = {
  '1.54': [200, 200],
  '2.13': [250, 122],
  '2.66': [296, 152],
  '2.9': [296, 128],
  '4.2': [400, 300],
  '5.8': [648, 480],
  '7.5': [800, 480],
}

export function dimensions(size: string, orientation: Orientation): [number, number] {
  const [w, h] = DISPLAY_SIZES[size] ?? [296, 128]
  return orientation === 'landscape' ? [w, h] : [h, w]
}

export const ELEMENT_LABELS: Record<ElementType, string> = {
  text: tk('Text'),
  price: tk('Price'),
  barcode: tk('Barcode'),
  qrcode: tk('QR code'),
  rect: tk('Box'),
  line: tk('Line'),
  image: tk('Image'),
}

const DEFAULTS: Record<ElementType, Partial<TemplateElement> & { width: number; height: number }> = {
  text: { width: 160, height: 24, content: '{product_name}', font_size: 16 },
  price: { width: 140, height: 56, content: '{price}', font_size: 40, font_weight: 'bold' },
  barcode: { width: 160, height: 40, content: '{ean}' },
  qrcode: { width: 64, height: 64, content: '{url}' },
  rect: { width: 100, height: 40 },
  line: { width: 200, height: 2 },
  image: { width: 96, height: 96, content: '{image}' },
}

export function newElementId(): string {
  return `el_${Math.random().toString(36).slice(2, 8)}`
}

export function createElement(type: ElementType, canvasW: number, canvasH: number): TemplateElement {
  const d = DEFAULTS[type]
  return fitElement(
    {
      id: newElementId(),
      type,
      x: 8,
      y: 8,
      content: '',
      font_size: 16,
      font_weight: 'normal',
      align: 'left',
      color: 'black',
      fill: 'none',
      ...d,
    },
    canvasW,
    canvasH,
  )
}

/** Keep an element fully inside the canvas (shrinking it if necessary). */
export function fitElement(el: TemplateElement, canvasW: number, canvasH: number): TemplateElement {
  const width = clamp(Math.round(el.width), 1, canvasW)
  const height = clamp(Math.round(el.height), 1, canvasH)
  return {
    ...el,
    width,
    height,
    x: clamp(Math.round(el.x), 0, canvasW - width),
    y: clamp(Math.round(el.y), 0, canvasH - height),
  }
}

/** Replace inks that the colour mode cannot display. */
export function sanitizeColors(el: TemplateElement, mode: ColorMode): TemplateElement {
  const allowed = COLOR_MODE_INKS[mode]
  return {
    ...el,
    color: allowed.includes(el.color) ? el.color : 'black',
    fill: el.fill === 'none' || allowed.includes(el.fill as InkColor) ? el.fill : 'none',
  }
}

export function clamp(n: number, min: number, max: number): number {
  return Math.min(Math.max(n, min), Math.max(min, max))
}
