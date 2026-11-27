import type { ColorMode, ElementType, InkColor, Orientation, TemplateElement } from '@/lib/types'

import { COLOR_MODE_INKS } from './ink'
import { tk } from '@/i18n'

/** Mirrors DISPLAY_SIZES on the API (landscape native resolution). */
export const DISPLAY_SIZES: Record<string, [number, number]> = {
  '1.54': [200, 200],
  '2.13': [250, 122],
  '2.66': [296, 152],
  '2.9': [296, 128],
  '3.5': [384, 184],
  '4.2': [400, 300],
  '4.3': [522, 122],
  '5.8': [648, 480],
  '7.5': [800, 480],
  '10.1': [1280, 800],
  '12.5': [1304, 984],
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
      font_style: 'normal',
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

// ---- Text size --------------------------------------------------------------------------------

export const FONT_MIN = 6
export const FONT_MAX = 200
/** Quick picks in the editor. */
export const FONT_PRESETS = [
  { label: 'S', size: 12 },
  { label: 'M', size: 18 },
  { label: 'L', size: 28 },
  { label: 'XL', size: 40 },
  { label: 'XXL', size: 64 },
] as const
const FONT_STACK = "Inter, 'Geist Variable', system-ui, sans-serif"

/** One step bigger or smaller: fine steps for small text, bigger steps for large text. */
export function stepFontSize(size: number, direction: 1 | -1): number {
  const step = size < 20 ? 1 : size < 60 ? 2 : 4
  return clamp(size + direction * step, FONT_MIN, FONT_MAX)
}

let measureCtx: CanvasRenderingContext2D | null | undefined
function textWidth(text: string, size: number, bold: boolean, italic = false): number {
  if (measureCtx === undefined) {
    try {
      measureCtx = document.createElement('canvas').getContext('2d')
    } catch {
      measureCtx = null
    }
  }
  if (!measureCtx) return text.length * size * 0.55
  measureCtx.font = `${italic ? 'italic ' : ''}${bold ? 700 : 400} ${size}px ${FONT_STACK}`
  return measureCtx.measureText(text).width
}

/** Price text splits into the main part and smaller decimals, like on the label. */
const PRICE_RE = /^(.*?)([.,]\d{1,2})$/

/**
 * Font size the label will really use for [text] in this element. Mirrors the server renderer:
 * text shrinks until it fits the box (down to 60 % or 8 px); prices shrink only to fit the width.
 */
export function fittedFontSize(el: TemplateElement, text: string): number {
  const size = el.font_size
  const bold = el.font_weight === 'bold'
  const italic = el.font_style === 'italic'
  const price = el.type === 'price' ? PRICE_RE.exec(text) : null
  if (price) {
    const total = textWidth(price[1]!, size, bold, italic) + textWidth(price[2]!, Math.max(6, size * 0.5), bold, italic)
    return total > el.width ? Math.floor(size * Math.max(0.5, el.width / total)) : size
  }
  const floor = Math.max(8, Math.floor(size * 0.6))
  for (let s = size; s > floor; s--) {
    if (textWidth(text, s, bold, italic) <= el.width && s <= el.height * 1.25) return s
  }
  return floor
}

/** Box size that shows [text] at its full font size (kept inside the canvas by fitElement). */
export function boxForText(el: TemplateElement, text: string): Pick<TemplateElement, 'width' | 'height'> {
  const bold = el.font_weight === 'bold'
  const italic = el.font_style === 'italic'
  const price = el.type === 'price' ? PRICE_RE.exec(text) : null
  const needW = price
    ? textWidth(price[1]!, el.font_size, bold, italic) +
      textWidth(price[2]!, Math.max(6, el.font_size * 0.5), bold, italic)
    : textWidth(text, el.font_size, bold, italic)
  return {
    width: Math.max(el.width, Math.ceil(needW + 6)),
    height: Math.max(el.height, Math.ceil(el.font_size * 1.2)),
  }
}
