import { useMemo } from 'react'

import { encodeBarcode } from '@/lib/barcode'
import { cn } from '@/lib/utils'

/** Scannable barcode (EAN-13/UPC-A/EAN-8 or Code 128) drawn as SVG, with the number underneath. */
export function Barcode({
  value,
  className,
  svgClassName = 'h-12',
  barHeight = 36,
}: {
  value: string
  className?: string
  /** Height of the bars area (Tailwind class). */
  svgClassName?: string
  barHeight?: number
}) {
  const encoded = useMemo(() => encodeBarcode(value), [value])
  const runs = useMemo(() => {
    if (!encoded) return []
    const out: { x: number; w: number }[] = []
    const m = encoded.modules
    for (let i = 0; i < m.length;) {
      if (m[i] === '1') {
        let j = i
        while (m[j] === '1') j++
        out.push({ x: i, w: j - i })
        i = j
      } else i++
    }
    return out
  }, [encoded])

  if (!encoded) return <span className={cn('font-mono text-xs text-muted-foreground', className)}>{value}</span>

  const quiet = 6
  const width = encoded.modules.length + quiet * 2
  return (
    <figure className={cn('flex min-w-0 flex-col items-center gap-1', className)} title={`${encoded.kind}: ${value}`}>
      <svg
        viewBox={`0 0 ${width} ${barHeight}`}
        preserveAspectRatio="none"
        className={cn('w-full rounded-sm bg-white', svgClassName)}
        role="img"
        aria-label={`${encoded.kind} ${value}`}
        shapeRendering="crispEdges"
      >
        {runs.map((r) => (
          <rect key={r.x} x={r.x + quiet} y={0} width={r.w} height={barHeight} fill="#111" />
        ))}
      </svg>
      <figcaption className="w-full text-center font-mono text-xs leading-none tracking-[0.2em] text-muted-foreground">
        {value}
      </figcaption>
    </figure>
  )
}
