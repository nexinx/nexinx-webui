import { memo, useId, type PointerEvent as ReactPointerEvent, type SVGProps } from 'react'

import type { TemplateElement } from '@/lib/types'

import { fittedFontSize } from './editor-utils'
import { fillPlaceholders, INK, PAPER, SAMPLE } from './ink'
import { t } from '@/i18n'

function hash(str: string): number {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619)
  return h >>> 0
}

function Barcode({ el }: { el: TemplateElement }) {
  const seed = hash(el.content || el.id)
  const bars: { x: number; w: number }[] = []
  const unit = Math.max(1, el.width / 95)
  let x = 0
  let i = 0
  while (x < el.width - unit) {
    const w = unit * (((seed >> (i % 24)) & 3) + 1)
    if (i % 2 === 0) bars.push({ x, w })
    x += w
    i++
  }
  const showDigits = el.height >= 24
  const barH = showDigits ? el.height - 10 : el.height
  return (
    <g>
      {bars.map((b, idx) => (
        <rect key={idx} x={el.x + b.x} y={el.y} width={b.w} height={barH} fill={INK[el.color]} />
      ))}
      {showDigits && (
        <text
          x={el.x + el.width / 2}
          y={el.y + el.height - 1}
          fontSize={9}
          textAnchor="middle"
          fill={INK[el.color]}
          fontFamily="ui-monospace, monospace"
        >
          {fillPlaceholders(el.content).slice(0, 20)}
        </text>
      )}
    </g>
  )
}

function QrCode({ el }: { el: TemplateElement }) {
  const n = 21
  const size = Math.min(el.width, el.height)
  const cell = size / n
  const seed = hash(el.content || el.id)
  const finder = (r: number, c: number) => (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7)
  const cells: { r: number; c: number }[] = []
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (finder(r, c)) continue
      if (hash(`${seed}:${r}:${c}`) % 2 === 0) cells.push({ r, c })
    }
  }
  const fill = INK[el.color]
  return (
    <g>
      {cells.map(({ r, c }) => (
        <rect key={`${r}-${c}`} x={el.x + c * cell} y={el.y + r * cell} width={cell} height={cell} fill={fill} />
      ))}
      {[
        [0, 0],
        [0, n - 7],
        [n - 7, 0],
      ].map(([r, c]) => (
        <QrFinder key={`${r}-${c}`} x={el.x + c! * cell} y={el.y + r! * cell} cell={cell} fill={fill} />
      ))}
    </g>
  )
}

/** One of the three square position markers of a QR code. */
function QrFinder({ x, y, cell, fill }: { x: number; y: number; cell: number; fill: string }) {
  return (
    <g>
      <rect x={x} y={y} width={7 * cell} height={7 * cell} fill={fill} />
      <rect x={x + cell} y={y + cell} width={5 * cell} height={5 * cell} fill={PAPER} />
      <rect x={x + 2 * cell} y={y + 2 * cell} width={3 * cell} height={3 * cell} fill={fill} />
    </g>
  )
}

function TextEl({ el, scope }: { el: TemplateElement; scope: string }) {
  let content = fillPlaceholders(el.content)
  if (el.type === 'price' && !content) content = SAMPLE.price
  const anchor = el.align === 'center' ? 'middle' : el.align === 'right' ? 'end' : 'start'
  const tx = el.align === 'center' ? el.x + el.width / 2 : el.align === 'right' ? el.x + el.width : el.x
  const clipId = `${scope}-clip-${el.id.replace(/[^\w-]/g, '_')}`
  // Same size the label renderer uses: text that doesn't fit its box is shrunk.
  const size = fittedFontSize(el, content)

  // Prices render the decimals smaller and raised, as on real shelf labels.
  const priceMatch = el.type === 'price' ? /^(.*?)([.,]\d{1,2})$/.exec(content) : null

  return (
    <g clipPath={`url(#${clipId})`}>
      <clipPath id={clipId}>
        <rect x={el.x} y={el.y} width={el.width} height={el.height} />
      </clipPath>
      {el.fill !== 'none' && <rect x={el.x} y={el.y} width={el.width} height={el.height} fill={INK[el.fill]} />}
      <text
        x={tx}
        y={el.y + el.height / 2}
        dominantBaseline="central"
        textAnchor={anchor}
        fontSize={size}
        fontWeight={el.font_weight === 'bold' ? 700 : 400}
        fontStyle={el.font_style === 'italic' ? 'italic' : 'normal'}
        fill={INK[el.color]}
        fontFamily="Inter, 'Geist Variable', system-ui, sans-serif"
      >
        {priceMatch ? (
          <>
            {priceMatch[1]}
            <tspan fontSize={size * 0.5} dy={-size * 0.22}>
              {priceMatch[2]}
            </tspan>
          </>
        ) : (
          content
        )}
      </text>
    </g>
  )
}

/** Where the product image goes: a framed picture symbol (the real image is filled in per product). */
function ImagePlaceholder({ el }: { el: TemplateElement }) {
  const s = Math.min(el.width, el.height)
  const cx = el.x + el.width / 2
  const cy = el.y + el.height / 2
  const k = s / 48 // icon drawn on a 48-unit grid
  const which = /\{image_(\d+)\}/.exec(el.content)?.[1]
  return (
    <g>
      <rect
        x={el.x + 0.5}
        y={el.y + 0.5}
        width={Math.max(0, el.width - 1)}
        height={Math.max(0, el.height - 1)}
        fill="#e7e5dc"
        stroke={INK.black}
        strokeDasharray="4 3"
      />
      <g
        transform={`translate(${cx - 24 * k} ${cy - 24 * k}) scale(${k})`}
        fill="none"
        stroke={INK.black}
        strokeWidth={2.5}
      >
        <rect x={8} y={10} width={32} height={28} rx={3} />
        <circle cx={18} cy={19} r={3} />
        <path d="M8 34 L20 24 L28 31 L33 27 L40 33" strokeLinejoin="round" />
      </g>
      {which && s >= 40 && (
        <text x={el.x + 4} y={el.y + 12} fontSize={10} fill={INK.black} fontFamily="ui-monospace, monospace">
          #{which}
        </text>
      )}
    </g>
  )
}

export function ElementShape({ el, scope }: { el: TemplateElement; scope: string }) {
  switch (el.type) {
    case 'text':
    case 'price':
      return <TextEl el={el} scope={scope} />
    case 'barcode':
      return <Barcode el={el} />
    case 'qrcode':
      return <QrCode el={el} />
    case 'rect':
      return (
        <rect
          x={el.x + 0.5}
          y={el.y + 0.5}
          width={Math.max(0, el.width - 1)}
          height={Math.max(0, el.height - 1)}
          fill={el.fill === 'none' ? 'none' : INK[el.fill]}
          stroke={el.fill === 'none' ? INK[el.color] : 'none'}
        />
      )
    case 'line':
      return <rect x={el.x} y={el.y} width={el.width} height={el.height} fill={INK[el.color]} />
    case 'image':
      return <ImagePlaceholder el={el} />
  }
}

interface PreviewProps extends Omit<SVGProps<SVGSVGElement>, 'onPointerDown'> {
  width: number
  height: number
  elements: TemplateElement[]
  selectedId?: string | null
  onElementPointerDown?: (id: string, e: ReactPointerEvent<SVGGElement>) => void
  bezel?: boolean
}

/** Renders a template at native resolution inside a scalable SVG. */
export const TemplatePreview = memo(function TemplatePreview({
  width,
  height,
  elements,
  selectedId,
  onElementPointerDown,
  bezel = true,
  className,
  ...rest
}: PreviewProps) {
  const scope = 'tp' + useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const pad = bezel ? Math.round(Math.max(width, height) * 0.035) + 4 : 0
  return (
    <svg
      viewBox={`${-pad} ${-pad} ${width + pad * 2} ${height + pad * 2}`}
      className={className}
      role="img"
      aria-label={t('Label preview')}
      {...rest}
    >
      {bezel && (
        <rect x={-pad} y={-pad} width={width + pad * 2} height={height + pad * 2} rx={pad * 0.8} fill="#2b2b2e" />
      )}
      <rect x={0} y={0} width={width} height={height} fill={PAPER} />
      {elements.map((el) => (
        <g
          key={el.id}
          onPointerDown={onElementPointerDown ? (e) => onElementPointerDown(el.id, e) : undefined}
          style={onElementPointerDown ? { cursor: 'move' } : undefined}
        >
          <ElementShape el={el} scope={scope} />
          {/* Transparent hit area so empty parts of an element are still draggable. */}
          {onElementPointerDown && <rect x={el.x} y={el.y} width={el.width} height={el.height} fill="transparent" />}
        </g>
      ))}
      {selectedId &&
        (() => {
          const el = elements.find((e) => e.id === selectedId)
          if (!el) return null
          const sw = Math.max(1, Math.max(width, height) / 300)
          return (
            <rect
              x={el.x - sw}
              y={el.y - sw}
              width={el.width + sw * 2}
              height={el.height + sw * 2}
              fill="none"
              stroke="#0ea5e9"
              strokeWidth={sw}
              strokeDasharray={`${sw * 4} ${sw * 2}`}
              pointerEvents="none"
            />
          )
        })()}
    </svg>
  )
})
