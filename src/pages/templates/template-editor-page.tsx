import {
  ArrowDownIcon,
  ArrowLeftIcon,
  ArrowUpIcon,
  BarcodeIcon,
  BoxIcon,
  DollarSignIcon,
  FileQuestionIcon,
  Loader2Icon,
  MinusIcon,
  QrCodeIcon,
  SaveIcon,
  Trash2Icon,
  TypeIcon,
  ImageIcon,
  type LucideIcon,
} from 'lucide-react'
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'

import { EmptyState } from '@/components/common/empty-state'
import { Field } from '@/components/common/field'
import { PageLoader } from '@/components/layout/page-loader'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { templatesApi, type TemplateInput } from '@/features/resources'
import { useAuth } from '@/hooks/use-auth'
import { getErrorMessage } from '@/lib/api'
import { canManage } from '@/lib/permissions'
import type { ColorMode, ElementType, InkColor, Orientation, Template, TemplateElement } from '@/lib/types'
import { cn } from '@/lib/utils'

import {
  clamp,
  createElement,
  dimensions,
  DISPLAY_SIZES,
  ELEMENT_LABELS,
  fitElement,
  sanitizeColors,
} from './editor-utils'
import { COLOR_MODE_INKS, COLOR_MODE_LABELS, INK, PLACEHOLDERS } from './ink'
import { TemplatePreview } from './template-preview'
import { t } from '@/i18n'

const ELEMENT_ICONS: Record<ElementType, LucideIcon> = {
  text: TypeIcon,
  price: DollarSignIcon,
  barcode: BarcodeIcon,
  qrcode: QrCodeIcon,
  rect: BoxIcon,
  line: MinusIcon,
  image: ImageIcon,
}

const EMPTY_DRAFT: TemplateInput = {
  name: '',
  description: '',
  size: '2.9',
  color_mode: 'bwr',
  orientation: 'landscape',
  elements: [],
  is_active: true,
}

function toDraft(t: Template): TemplateInput {
  return {
    name: t.name,
    description: t.description ?? '',
    size: t.size,
    color_mode: t.color_mode,
    orientation: t.orientation,
    elements: t.elements,
    is_active: t.is_active,
  }
}

export default function TemplateEditorPage() {
  const { id } = useParams()
  const query = templatesApi.useOne(id)

  if (id && query.isLoading) return <PageLoader />
  if (id && (query.isError || !query.data)) {
    return (
      <EmptyState
        icon={FileQuestionIcon}
        title={t('Template not found')}
        description={t('It may have been deleted.')}
        action={
          <Button asChild>
            <Link to="/templates">{t('Back to templates')}</Link>
          </Button>
        }
      />
    )
  }
  // Re-mount the editor when switching templates so local state resets cleanly.
  return <TemplateEditor key={id ?? 'new'} template={query.data ?? null} />
}

function TemplateEditor({ template }: { template: Template | null }) {
  const { user } = useAuth()
  const readOnly = !canManage(user)
  const navigate = useNavigate()
  const create = templatesApi.useCreate()
  const update = templatesApi.useUpdate()

  const initial = useMemo(() => (template ? toDraft(template) : EMPTY_DRAFT), [template])
  const [draft, setDraft] = useState<TemplateInput>(initial)
  const [baseline, setBaseline] = useState(() => JSON.stringify(initial))
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [nameError, setNameError] = useState<string | null>(null)
  const saving = create.isPending || update.isPending

  const [W, H] = dimensions(draft.size, draft.orientation)
  const selected = draft.elements.find((e) => e.id === selectedId) ?? null
  const dirty = JSON.stringify(draft) !== baseline

  // Warn before closing the tab with unsaved changes.
  useEffect(() => {
    if (!dirty) return
    const handler = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', handler)
    return () => window.removeEventListener('beforeunload', handler)
  }, [dirty])

  // ---- Draft mutations ------------------------------------------------------

  const setElements = useCallback((fn: (els: TemplateElement[]) => TemplateElement[]) => {
    setDraft((d) => ({ ...d, elements: fn(d.elements) }))
  }, [])

  const updateElement = useCallback((id: string, patch: Partial<TemplateElement>) => {
    setDraft((d) => {
      const [w, h] = dimensions(d.size, d.orientation)
      return { ...d, elements: d.elements.map((e) => (e.id === id ? fitElement({ ...e, ...patch }, w, h) : e)) }
    })
  }, [])

  const setCanvas = (patch: Partial<Pick<TemplateInput, 'size' | 'orientation' | 'color_mode'>>) => {
    setDraft((d) => {
      const next = { ...d, ...patch }
      const [w, h] = dimensions(next.size, next.orientation)
      return { ...next, elements: next.elements.map((e) => sanitizeColors(fitElement(e, w, h), next.color_mode)) }
    })
  }

  const addElement = (type: ElementType) => {
    const el = createElement(type, W, H)
    setElements((els) => [...els, el])
    setSelectedId(el.id)
  }

  const removeElement = (id: string) => {
    setElements((els) => els.filter((e) => e.id !== id))
    setSelectedId(null)
  }

  const moveLayer = (id: string, dir: -1 | 1) => {
    setElements((els) => {
      const i = els.findIndex((e) => e.id === id)
      const j = i + dir
      if (i < 0 || j < 0 || j >= els.length) return els
      const copy = [...els]
      ;[copy[i], copy[j]] = [copy[j]!, copy[i]!]
      return copy
    })
  }

  // ---- Drag to move ---------------------------------------------------------

  const svgRef = useRef<SVGSVGElement>(null)

  const toSvgPoint = (clientX: number, clientY: number) => {
    const svg = svgRef.current
    const ctm = svg?.getScreenCTM()
    if (!svg || !ctm) return { x: 0, y: 0 }
    const p = new DOMPoint(clientX, clientY).matrixTransform(ctm.inverse())
    return { x: p.x, y: p.y }
  }

  const onElementPointerDown = (elId: string, e: PointerEvent<SVGGElement>) => {
    e.stopPropagation()
    setSelectedId(elId)
    if (readOnly || e.button !== 0) return
    e.preventDefault()
    const el = draft.elements.find((x) => x.id === elId)
    if (!el) return
    const start = toSvgPoint(e.clientX, e.clientY)
    const offset = { x: start.x - el.x, y: start.y - el.y }

    const onMove = (ev: globalThis.PointerEvent) => {
      const p = toSvgPoint(ev.clientX, ev.clientY)
      updateElement(elId, { x: clamp(p.x - offset.x, 0, W - el.width), y: clamp(p.y - offset.y, 0, H - el.height) })
    }
    const onUp = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
  }

  const onCanvasKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!selected || readOnly) return
    const step = e.shiftKey ? 10 : 1
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    }
    if (moves[e.key]) {
      e.preventDefault()
      const [dx, dy] = moves[e.key]!
      updateElement(selected.id, { x: selected.x + dx, y: selected.y + dy })
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault()
      removeElement(selected.id)
    } else if (e.key === 'Escape') {
      setSelectedId(null)
    }
  }

  // ---- Save -----------------------------------------------------------------

  const save = async () => {
    const name = draft.name.trim()
    if (!name) {
      setNameError(t('Name is required'))
      document.getElementById('tpl-name')?.focus()
      return
    }
    setNameError(null)
    const payload: TemplateInput = { ...draft, name, description: draft.description?.trim() || null }
    try {
      if (template) {
        const saved = await update.mutateAsync({ id: template.id, data: payload })
        setBaseline(JSON.stringify(toDraft(saved)))
        setDraft(toDraft(saved))
        toast.success(t('Template saved'))
      } else {
        const saved = await create.mutateAsync(payload)
        setBaseline(JSON.stringify(toDraft(saved)))
        toast.success(t('Template created'))
        navigate(`/templates/${saved.id}`, { replace: true })
      }
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const inks = COLOR_MODE_INKS[draft.color_mode]

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="icon" asChild aria-label={t('Back to templates')}>
            <Link to="/templates">
              <ArrowLeftIcon />
            </Link>
          </Button>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              {template ? draft.name || t('Untitled template') : t('New template')}
            </h1>
            <p className="text-sm text-muted-foreground">
              {draft.size}&quot; · {W}×{H}px · {t(COLOR_MODE_LABELS[draft.color_mode])}
              {dirty && !readOnly && <span className="ml-2 text-amber-600">{t('● Unsaved changes')}</span>}
            </p>
          </div>
        </div>
        {!readOnly && (
          <div className="flex gap-2">
            {template && dirty && (
              <Button
                variant="outline"
                onClick={() => {
                  setDraft(JSON.parse(baseline) as TemplateInput)
                  setSelectedId(null)
                }}
                disabled={saving}
              >
                Discard
              </Button>
            )}
            <Button onClick={save} disabled={saving || (!!template && !dirty)}>
              {saving ? <Loader2Icon className="animate-spin" /> : <SaveIcon />}
              {template ? t('Save changes') : t('Create template')}
            </Button>
          </div>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        {/* Canvas + layers */}
        <div className="space-y-4">
          <Card className="gap-0 py-0">
            {!readOnly && (
              <div
                className="flex flex-wrap items-center gap-1 border-b p-2"
                role="toolbar"
                aria-label={t('Add element')}
              >
                <span className="mr-1 px-1 text-xs font-medium text-muted-foreground">{t('Add')}</span>
                {(Object.keys(ELEMENT_LABELS) as ElementType[]).map((type) => {
                  const Icon = ELEMENT_ICONS[type]
                  return (
                    <Button key={type} variant="ghost" size="sm" onClick={() => addElement(type)}>
                      <Icon /> {t(ELEMENT_LABELS[type])}
                    </Button>
                  )
                })}
              </div>
            )}
            <div
              tabIndex={0}
              onKeyDown={onCanvasKeyDown}
              onPointerDown={() => setSelectedId(null)}
              className="flex min-h-72 items-center justify-center bg-[radial-gradient(var(--border)_1px,transparent_1px)] [background-size:16px_16px] p-6 outline-none focus-visible:ring-2 focus-visible:ring-ring md:p-10"
              aria-label={t(
                t('Template canvas. Select an element, then use arrow keys to move it and Delete to remove it.'),
              )}
            >
              <TemplatePreview
                ref={svgRef}
                width={W}
                height={H}
                elements={draft.elements}
                selectedId={selectedId}
                onElementPointerDown={onElementPointerDown}
                className="max-h-[60vh] w-full max-w-3xl touch-none drop-shadow-xl select-none"
                style={{ aspectRatio: `${W} / ${H}` }}
              />
            </div>
            {!readOnly && (
              <p className="border-t px-3 py-2 text-xs text-muted-foreground">
                {t('Drag elements to position them. Arrow keys nudge by 1px (Shift: 10px).')}{' '}
                {t('Placeholders like {example} are filled with product data on the device.', { example: '{price}' })}
              </p>
            )}
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t('Layers')}</CardTitle>
              <CardDescription>{t('Elements are drawn top to bottom; later layers appear on top.')}</CardDescription>
            </CardHeader>
            <CardContent>
              {draft.elements.length === 0 ? (
                <p className="py-4 text-center text-sm text-muted-foreground">
                  {readOnly ? t('This template has no elements.') : t('No elements yet. Use the toolbar to add one.')}
                </p>
              ) : (
                <ul className="divide-y rounded-lg border">
                  {draft.elements.map((el, i) => {
                    const Icon = ELEMENT_ICONS[el.type]
                    return (
                      <li
                        key={el.id}
                        className={cn(
                          'flex items-center gap-2 px-3 py-2 text-sm',
                          el.id === selectedId && 'bg-primary/5',
                        )}
                      >
                        <button
                          type="button"
                          className="flex min-w-0 flex-1 items-center gap-2 text-left"
                          onClick={() => setSelectedId(el.id)}
                        >
                          <Icon className="size-4 shrink-0 text-muted-foreground" />
                          <span className="font-medium">{t(ELEMENT_LABELS[el.type])}</span>
                          <span className="truncate text-muted-foreground">{el.content}</span>
                        </button>
                        <span className="hidden font-mono text-xs text-muted-foreground sm:inline">
                          {el.x},{el.y} · {el.width}×{el.height}
                        </span>
                        {!readOnly && (
                          <div className="flex">
                            <IconButton
                              label={t('Move layer down')}
                              disabled={i === 0}
                              onClick={() => moveLayer(el.id, -1)}
                            >
                              <ArrowUpIcon />
                            </IconButton>
                            <IconButton
                              label={t('Move layer up')}
                              disabled={i === draft.elements.length - 1}
                              onClick={() => moveLayer(el.id, 1)}
                            >
                              <ArrowDownIcon />
                            </IconButton>
                            <IconButton label={t('Delete element')} onClick={() => removeElement(el.id)}>
                              <Trash2Icon />
                            </IconButton>
                          </div>
                        )}
                      </li>
                    )
                  })}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Side panel */}
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t('Template')}</CardTitle>
            </CardHeader>
            <CardContent>
              <fieldset disabled={readOnly} className="grid gap-4">
                <Field label={t('Name')} htmlFor="tpl-name" error={nameError ?? undefined}>
                  <Input
                    id="tpl-name"
                    value={draft.name}
                    maxLength={120}
                    placeholder={t('Standard price tag')}
                    aria-invalid={!!nameError}
                    onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
                  />
                </Field>
                <Field label={t('Description')} htmlFor="tpl-desc">
                  <Textarea
                    id="tpl-desc"
                    rows={2}
                    maxLength={2000}
                    value={draft.description ?? ''}
                    onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))}
                  />
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label={t('Display size')} htmlFor="tpl-size">
                    <Select value={draft.size} onValueChange={(size) => setCanvas({ size })} disabled={readOnly}>
                      <SelectTrigger id="tpl-size" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.entries(DISPLAY_SIZES).map(([s, [w, h]]) => (
                          <SelectItem key={s} value={s}>
                            {s}&quot;{' '}
                            <span className="text-muted-foreground">
                              {w}×{h}
                            </span>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                  <Field label={t('Orientation')} htmlFor="tpl-orientation">
                    <Select
                      value={draft.orientation}
                      onValueChange={(v) => setCanvas({ orientation: v as Orientation })}
                      disabled={readOnly}
                    >
                      <SelectTrigger id="tpl-orientation" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="landscape">{t('Landscape')}</SelectItem>
                        <SelectItem value="portrait">{t('Portrait')}</SelectItem>
                      </SelectContent>
                    </Select>
                  </Field>
                </div>
                <Field
                  label={t('Colour mode')}
                  htmlFor="tpl-color"
                  hint={t('Colours not supported by the panel are converted automatically.')}
                >
                  <Select
                    value={draft.color_mode}
                    onValueChange={(v) => setCanvas({ color_mode: v as ColorMode })}
                    disabled={readOnly}
                  >
                    <SelectTrigger id="tpl-color" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {(Object.keys(COLOR_MODE_LABELS) as ColorMode[]).map((m) => (
                        <SelectItem key={m} value={m}>
                          {t(COLOR_MODE_LABELS[m])}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <div className="flex items-center justify-between rounded-lg border p-3">
                  <div>
                    <p className="text-sm font-medium">{t('Active')}</p>
                    <p className="text-xs text-muted-foreground">{t("Inactive templates can't be assigned.")}</p>
                  </div>
                  <Switch
                    checked={draft.is_active}
                    onCheckedChange={(is_active) => setDraft((d) => ({ ...d, is_active }))}
                    aria-label={t('Template active')}
                  />
                </div>
                {template && (
                  <p className="text-xs text-muted-foreground">
                    Used as default by <Badge variant="secondary">{template.rack_count}</Badge> rack(s).
                  </p>
                )}
              </fieldset>
            </CardContent>
          </Card>

          {selected && (
            <ElementPanel
              key={selected.id}
              el={selected}
              inks={inks}
              canvas={[W, H]}
              readOnly={readOnly}
              onChange={(patch) => updateElement(selected.id, patch)}
              onDelete={() => removeElement(selected.id)}
            />
          )}
        </div>
      </div>
    </div>
  )
}

function IconButton({
  label,
  children,
  ...props
}: { label: string; children: ReactNode } & ComponentProps<typeof Button>) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={label} {...props}>
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}

/** Numeric input that allows temporary empty/invalid text while typing. */
function NumField({
  id,
  label,
  value,
  min,
  max,
  onCommit,
  disabled,
}: {
  id: string
  label: string
  value: number
  min: number
  max: number
  onCommit: (n: number) => void
  disabled?: boolean
}) {
  const [text, setText] = useState(String(value))
  // Sync with external changes (dragging, clamping) without an effect.
  const [synced, setSynced] = useState(value)
  if (synced !== value) {
    setSynced(value)
    setText(String(value))
  }
  return (
    <div className="grid gap-1">
      <label htmlFor={id} className="text-xs text-muted-foreground">
        {label}
      </label>
      <Input
        id={id}
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        value={text}
        disabled={disabled}
        className="h-8"
        onChange={(e) => {
          setText(e.target.value)
          const n = Number.parseInt(e.target.value, 10)
          if (!Number.isNaN(n)) onCommit(clamp(n, min, max))
        }}
        onBlur={() => setText(String(value))}
      />
    </div>
  )
}

function InkPicker({
  label,
  value,
  options,
  onChange,
  disabled,
}: {
  label: string
  value: string
  options: (InkColor | 'none')[]
  onChange: (v: InkColor | 'none') => void
  disabled?: boolean
}) {
  return (
    <div className="grid gap-1.5">
      <span className="text-xs text-muted-foreground">{label}</span>
      <div className="flex gap-1.5" role="radiogroup" aria-label={label}>
        {options.map((c) => (
          <button
            key={c}
            type="button"
            role="radio"
            aria-checked={value === c}
            aria-label={t(c)}
            title={c}
            disabled={disabled}
            onClick={() => onChange(c)}
            className={cn(
              'size-7 rounded-md border-2 transition-shadow disabled:opacity-50',
              value === c ? 'border-primary ring-2 ring-primary/30' : 'border-border',
            )}
            style={
              c === 'none'
                ? { background: 'repeating-linear-gradient(45deg,transparent 0 4px,var(--border) 4px 5px)' }
                : { background: INK[c] }
            }
          />
        ))}
      </div>
    </div>
  )
}

function ElementPanel({
  el,
  inks,
  canvas: [W, H],
  readOnly,
  onChange,
  onDelete,
}: {
  el: TemplateElement
  inks: InkColor[]
  canvas: [number, number]
  readOnly: boolean
  onChange: (patch: Partial<TemplateElement>) => void
  onDelete: () => void
}) {
  const hasText = el.type === 'text' || el.type === 'price'
  const hasContent = el.type !== 'rect' && el.type !== 'line' && el.type !== 'image'
  const hasFill = hasText || el.type === 'rect'

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-base">{t(ELEMENT_LABELS[el.type])}</CardTitle>
        {!readOnly && (
          <Button variant="ghost" size="sm" className="text-destructive" onClick={onDelete}>
            <Trash2Icon /> {t('Remove')}
          </Button>
        )}
      </CardHeader>
      <CardContent>
        <fieldset disabled={readOnly} className="grid gap-4">
          {el.type === 'image' && (
            <Field
              label={t('Which image')}
              htmlFor="el-image"
              hint={t('Shows the product image. Add images in the product dialog; the first one is the main image.')}
            >
              <Select value={el.content || '{image}'} onValueChange={(content) => onChange({ content })}>
                <SelectTrigger id="el-image" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="{image}">{t('Main image')}</SelectItem>
                  {[2, 3, 4, 5].map((n) => (
                    <SelectItem key={n} value={`{image_${n}}`}>
                      {t('Image {n}', { n })}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          )}
          {hasContent && (
            <Field
              label={el.type === 'barcode' || el.type === 'qrcode' ? t('Data') : t('Content')}
              htmlFor="el-content"
              hint={`${t('Placeholders')}: ${PLACEHOLDERS.map((p) => `{${p}}`).join(' ')}`}
            >
              <Input
                id="el-content"
                value={el.content}
                maxLength={500}
                onChange={(e) => onChange({ content: e.target.value })}
              />
            </Field>
          )}

          <div className="grid grid-cols-4 gap-2">
            <NumField id="el-x" label="X" value={el.x} min={0} max={W - el.width} onCommit={(x) => onChange({ x })} />
            <NumField id="el-y" label="Y" value={el.y} min={0} max={H - el.height} onCommit={(y) => onChange({ y })} />
            <NumField
              id="el-w"
              label="W"
              value={el.width}
              min={1}
              max={W - el.x}
              onCommit={(width) => onChange({ width })}
            />
            <NumField
              id="el-h"
              label="H"
              value={el.height}
              min={1}
              max={H - el.y}
              onCommit={(height) => onChange({ height })}
            />
          </div>

          {hasText && (
            <div className="grid grid-cols-3 gap-2">
              <NumField
                id="el-font"
                label={t('Font size')}
                value={el.font_size}
                min={6}
                max={200}
                onCommit={(font_size) => onChange({ font_size })}
              />
              <div className="grid gap-1">
                <span className="text-xs text-muted-foreground">{t('Weight')}</span>
                <Select
                  value={el.font_weight}
                  onValueChange={(v) => onChange({ font_weight: v as TemplateElement['font_weight'] })}
                  disabled={readOnly}
                >
                  <SelectTrigger size="sm" className="w-full" aria-label={t('Font weight')}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="normal">{t('Normal')}</SelectItem>
                    <SelectItem value="bold">{t('Bold')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1">
                <span className="text-xs text-muted-foreground">{t('Align')}</span>
                <Select
                  value={el.align}
                  onValueChange={(v) => onChange({ align: v as TemplateElement['align'] })}
                  disabled={readOnly}
                >
                  <SelectTrigger size="sm" className="w-full" aria-label={t('Text alignment')}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="left">{t('Left')}</SelectItem>
                    <SelectItem value="center">{t('Center')}</SelectItem>
                    <SelectItem value="right">{t('Right')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}

          <div className={cn('flex flex-wrap gap-6', el.type === 'image' && 'hidden')}>
            <InkPicker
              label={el.type === 'rect' ? t('Border') : t('Colour')}
              value={el.color}
              options={inks}
              onChange={(c) => onChange({ color: c as InkColor })}
              disabled={readOnly}
            />
            {hasFill && (
              <InkPicker
                label={t('Background')}
                value={el.fill}
                options={['none', ...inks]}
                onChange={(fill) => onChange({ fill })}
                disabled={readOnly}
              />
            )}
          </div>
        </fieldset>
      </CardContent>
    </Card>
  )
}
