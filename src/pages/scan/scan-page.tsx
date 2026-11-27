import {
  ArrowRightIcon,
  CheckCircle2Icon,
  Loader2Icon,
  PackageIcon,
  RefreshCwIcon,
  RotateCcwIcon,
  TabletIcon,
  XCircleIcon,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'

import { BackLink } from '@/components/common/back-link'
import { PageHeader } from '@/components/common/page-header'
import { ScanInput } from '@/components/common/scan-input'
import { AUTO_TEMPLATE, TemplateSelect, templateIdOf } from '@/components/common/template-select'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label as UiLabel } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  labelsApi,
  lookupLabel,
  lookupProduct,
  useRackOptions,
  useReplaceLabel,
  useScanBind,
  useStationOptions,
} from '@/features/resources'
import { useAuth } from '@/hooks/use-auth'
import { getErrorMessage } from '@/lib/api'
import { formatLocation, formatPrice } from '@/lib/format'
import { LABEL_SIZES } from '@/lib/labels'
import { canManage } from '@/lib/permissions'
import { loadPref, savePref } from '@/lib/storage'
import type { ColorMode, Label, Product } from '@/lib/types'
import { cn } from '@/lib/utils'
import { COLOR_MODE_LABELS } from '@/pages/templates/ink'
import { t } from '@/i18n'

const AUTO = 'auto'

interface LogEntry {
  id: number
  ok: boolean
  text: string
  labelId?: string
}

interface Defaults {
  size: string
  colorMode: ColorMode
  stationId: string
}

function useDefaults() {
  const [defaults, setDefaults] = useState<Defaults>(() =>
    loadPref<Defaults>('scan-defaults', { size: '2.9', colorMode: 'bwr', stationId: AUTO }),
  )
  const update = (patch: Partial<Defaults>) =>
    setDefaults((d) => {
      const next = { ...d, ...patch }
      savePref('scan-defaults', next)
      return next
    })
  return [defaults, update] as const
}

function useLog() {
  const [log, setLog] = useState<LogEntry[]>([])
  const seq = useRef(0)
  const add = useCallback((ok: boolean, text: string, labelId?: string) => {
    seq.current += 1
    const entry = { id: seq.current, ok, text, labelId }
    setLog((l) => [entry, ...l].slice(0, 15))
    navigator.vibrate?.(ok ? 40 : [80, 60, 80])
  }, [])
  return [log, add] as const
}

export default function ScanPage() {
  const { user } = useAuth()
  const [defaults, setDefaults] = useDefaults()
  const [tab, setTab] = useState(() => loadPref('scan-tab', 'assign'))

  if (!canManage(user)) {
    return (
      <div className="space-y-6">
        <BackLink to="/labels" label={t('Labels')} />
        <PageHeader title={t('Scan')} />
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            {t('You need the Manager or Admin role to assign labels.')}
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="relative">
      <BackLink to="/labels" label={t('Labels')} className="mb-4 xl:absolute xl:top-0 xl:left-0 xl:mb-0" />
      <div className="mx-auto max-w-3xl space-y-6">
        <PageHeader
          title={t('Scan')}
          description={t('Use a handheld barcode scanner, or the camera on a phone or tablet.')}
        />
        <Tabs
          value={tab}
          onValueChange={(v) => {
            setTab(v)
            savePref('scan-tab', v)
          }}
        >
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="assign">{t('Assign')}</TabsTrigger>
            <TabsTrigger value="replace">{t('Replace')}</TabsTrigger>
            <TabsTrigger value="register">{t('Register')}</TabsTrigger>
          </TabsList>
          <TabsContent value="assign" className="mt-4">
            <AssignFlow defaults={defaults} setDefaults={setDefaults} />
          </TabsContent>
          <TabsContent value="replace" className="mt-4">
            <ReplaceFlow />
          </TabsContent>
          <TabsContent value="register" className="mt-4">
            <RegisterFlow defaults={defaults} setDefaults={setDefaults} />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  )
}

// ---- Assign: product -> label --------------------------------------------------------------

function AssignFlow({ defaults, setDefaults }: { defaults: Defaults; setDefaults: (p: Partial<Defaults>) => void }) {
  const scanBind = useScanBind()
  const racks = useRackOptions()
  const [log, addLog] = useLog()

  const [productCode, setProductCode] = useState('')
  const [product, setProduct] = useState<Product | null>(null)
  const [productError, setProductError] = useState<string | null>(null)
  const [looking, setLooking] = useState(false)
  const [tagValue, setTagValue] = useState('')
  const [existing, setExisting] = useState<Label | null | undefined>(undefined)

  const [rackId, setRackId] = useState<string>('none')
  const [level, setLevel] = useState('')
  const [slot, setSlot] = useState('')
  const [autoAdvance, setAutoAdvance] = useState(true)
  const [keepProduct, setKeepProduct] = useState(false)
  const [templateId, setTemplateId] = useState(AUTO_TEMPLATE)

  const productRef = useRef<HTMLInputElement>(null)
  const tagRef = useRef<HTMLInputElement>(null)
  const rack = racks.data?.find((r) => r.id === rackId)

  useEffect(() => {
    if (product) tagRef.current?.focus()
    else productRef.current?.focus()
  }, [product])

  const reset = () => {
    setProduct(null)
    setProductCode('')
    setTagValue('')
    setExisting(undefined)
    setProductError(null)
  }

  const onProduct = async (code: string) => {
    setLooking(true)
    setProductError(null)
    try {
      const p = await lookupProduct(code)
      if (!p) {
        setProductError(t('No product with barcode or SKU "{code}".', { code }))
        addLog(false, t('Unknown product {code}', { code }))
        setProductCode('')
      } else {
        setProduct(p)
      }
    } catch (err) {
      setProductError(getErrorMessage(err))
    } finally {
      setLooking(false)
    }
  }

  const onTagChange = (v: string) => {
    setTagValue(v)
    setExisting(undefined)
  }

  const onTag = async (tag: string) => {
    if (!product) return
    try {
      const found = await lookupLabel(tag)
      setExisting(found)
      const lv = level ? Number(level) : null
      const sl = slot ? Number(slot) : null
      const res = await scanBind.mutateAsync({
        product_code: product.barcode || product.sku,
        tag_id: tag,
        size: found ? undefined : defaults.size,
        color_mode: defaults.colorMode,
        template_id: templateIdOf(templateId),
        station_id: defaults.stationId === AUTO ? null : defaults.stationId,
        rack_id: rack ? rack.id : null,
        level: rack ? lv : null,
        slot: rack ? sl : null,
      })
      addLog(true, t(res.message) + (res.created ? ` (${t('new label registered')})` : ''), res.label.id)
      if (rack && autoAdvance && lv && sl) {
        if (sl < rack.slots_per_level) setSlot(String(sl + 1))
        else if (lv < rack.levels) {
          setLevel(String(lv + 1))
          setSlot('1')
        }
      }
      setTagValue('')
      setExisting(undefined)
      if (keepProduct) tagRef.current?.focus()
      else reset()
    } catch (err) {
      addLog(false, getErrorMessage(err))
      setTagValue('')
      tagRef.current?.focus()
    }
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <StepDot n={1} done={!!product} /> {t('Scan the product')}
          </CardTitle>
          <CardDescription>{t('Barcode on the product (EAN/UPC) or its SKU.')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {product ? (
            <div className="flex items-start justify-between gap-3 rounded-lg border bg-muted/30 p-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <PackageIcon className="size-4 shrink-0 text-muted-foreground" />
                  <span className="truncate font-medium">{product.name}</span>
                </div>
                <div className="mt-1 text-sm text-muted-foreground">
                  <span className="font-semibold text-foreground">{formatPrice(product.price, product.currency)}</span>
                  {' · '}SKU {product.sku}
                  {product.label_count > 0 && ` · on ${product.label_count} label(s)`}
                </div>
              </div>
              <Button variant="ghost" size="sm" onClick={reset}>
                <RotateCcwIcon /> {t('Change')}
              </Button>
            </div>
          ) : (
            <>
              <ScanInput
                ref={productRef}
                value={productCode}
                onChange={setProductCode}
                onScan={onProduct}
                placeholder={t('Scan or type product barcode / SKU')}
                disabled={looking}
                autoFocus
                cameraTitle={t('Scan product barcode')}
              />
              {productError && (
                <p className="text-sm text-destructive">
                  {productError}{' '}
                  <Link to="/products?new=1" className="underline underline-offset-4">
                    {t('Create product')}
                  </Link>
                </p>
              )}
            </>
          )}
        </CardContent>
      </Card>

      <Card className={cn(!product && 'opacity-60')}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <StepDot n={2} done={false} /> {t('Scan the label')}
          </CardTitle>
          <CardDescription>
            {t('The barcode on the back of the ePaper label. New labels are registered automatically.')}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <ScanInput
            ref={tagRef}
            value={tagValue}
            onChange={onTagChange}
            onScan={onTag}
            placeholder={t('Scan label tag ID, e.g. 4F00000F2EDE')}
            disabled={!product || scanBind.isPending}
            cameraTitle={t('Scan label barcode')}
          />
          {scanBind.isPending && (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2Icon className="size-4 animate-spin" /> {t('Assigning and sending to the label…')}
            </p>
          )}
          {existing?.product && existing.product.id !== product?.id && (
            <p className="text-sm text-amber-700 dark:text-amber-400">
              This label showed {existing.product.name}; it is being reassigned.
            </p>
          )}
          <div className="grid gap-1.5">
            <UiLabel htmlFor="scan-template">{t('Template')}</UiLabel>
            <TemplateSelect id="scan-template" value={templateId} onChange={setTemplateId} />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <Checkbox checked={keepProduct} onCheckedChange={(v) => setKeepProduct(v === true)} />
            {t('Keep this product for the next label (several labels for one product)')}
          </label>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t('Placement & new-label defaults')}</CardTitle>
          <CardDescription>{t('Optional. Remembered on this device.')}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="grid gap-1.5 sm:col-span-1">
              <UiLabel htmlFor="scan-rack">{t('Rack')}</UiLabel>
              <Select
                value={rackId}
                onValueChange={(v) => {
                  setRackId(v)
                  const r = racks.data?.find((x) => x.id === v)
                  setLevel(r ? '1' : '')
                  setSlot(r ? '1' : '')
                }}
              >
                <SelectTrigger id="scan-rack" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">{t('No rack / keep current')}</SelectItem>
                  {racks.data?.map((r) => (
                    <SelectItem key={r.id} value={r.id}>
                      {r.code} · {r.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <UiLabel htmlFor="scan-level">
                {t('Level')} {rack && `(1–${rack.levels})`}
              </UiLabel>
              <Input
                id="scan-level"
                type="number"
                min={1}
                max={rack?.levels}
                value={level}
                onChange={(e) => setLevel(e.target.value)}
                disabled={!rack}
                inputMode="numeric"
              />
            </div>
            <div className="grid gap-1.5">
              <UiLabel htmlFor="scan-slot">
                {t('Slot')} {rack && `(1–${rack.slots_per_level})`}
              </UiLabel>
              <Input
                id="scan-slot"
                type="number"
                min={1}
                max={rack?.slots_per_level}
                value={slot}
                onChange={(e) => setSlot(e.target.value)}
                disabled={!rack}
                inputMode="numeric"
              />
            </div>
          </div>
          {rack && (
            <label className="-mt-1 flex items-center gap-2 text-sm">
              <Checkbox checked={autoAdvance} onCheckedChange={(v) => setAutoAdvance(v === true)} />
              {t('Move to the next slot after each label')}
            </label>
          )}
          <NewLabelDefaults defaults={defaults} setDefaults={setDefaults} />
        </CardContent>
      </Card>

      <ScanLog log={log} />
    </div>
  )
}

// ---- Replace: old label -> new label ---------------------------------------------------------

function ReplaceFlow() {
  const replace = useReplaceLabel()
  const [log, addLog] = useLog()
  const [oldValue, setOldValue] = useState('')
  const [oldLabel, setOldLabel] = useState<Label | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [newValue, setNewValue] = useState('')
  const oldRef = useRef<HTMLInputElement>(null)
  const newRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (oldLabel) newRef.current?.focus()
    else oldRef.current?.focus()
  }, [oldLabel])

  const reset = () => {
    setOldLabel(null)
    setOldValue('')
    setNewValue('')
    setError(null)
  }

  const onOld = async (tag: string) => {
    setError(null)
    try {
      const found = await lookupLabel(tag)
      if (!found) {
        setError(t('Label {tag} is not registered.', { tag }))
        setOldValue('')
        return
      }
      setOldLabel(found)
    } catch (err) {
      setError(getErrorMessage(err))
    }
  }

  const onNew = async (tag: string) => {
    if (!oldLabel) return
    try {
      const res = await replace.mutateAsync({ old_tag_id: oldLabel.tag_id, new_tag_id: tag })
      addLog(true, res.message, res.label.id)
      reset()
    } catch (err) {
      addLog(false, getErrorMessage(err))
      setNewValue('')
      newRef.current?.focus()
    }
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <StepDot n={1} done={!!oldLabel} /> {t('Scan the old label')}
          </CardTitle>
          <CardDescription>
            {t('The broken or outgoing label. It is removed from the system after the swap.')}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {oldLabel ? (
            <div className="flex items-start justify-between gap-3 rounded-lg border bg-muted/30 p-3">
              <div className="min-w-0 text-sm">
                <div className="flex items-center gap-2 font-mono font-medium">
                  <TabletIcon className="size-4 text-muted-foreground" /> {oldLabel.tag_id}
                </div>
                <div className="mt-1 text-muted-foreground">
                  {oldLabel.product ? oldLabel.product.name : t('No product')} · {oldLabel.size}" ·{' '}
                  {formatLocation(oldLabel)}
                </div>
              </div>
              <Button variant="ghost" size="sm" onClick={reset}>
                <RotateCcwIcon /> {t('Change')}
              </Button>
            </div>
          ) : (
            <ScanInput
              ref={oldRef}
              value={oldValue}
              onChange={setOldValue}
              onScan={onOld}
              placeholder={t('Scan old label tag ID')}
              autoFocus
              cameraTitle={t('Scan old label')}
            />
          )}
          {error && <p className="text-sm text-destructive">{error}</p>}
        </CardContent>
      </Card>

      <Card className={cn(!oldLabel && 'opacity-60')}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <StepDot n={2} done={false} /> {t('Scan the new label')}
          </CardTitle>
          <CardDescription>
            {t('It takes over the product, template, base station and slot, and is updated right away.')}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <ScanInput
            ref={newRef}
            value={newValue}
            onChange={setNewValue}
            onScan={onNew}
            placeholder={t('Scan new label tag ID')}
            disabled={!oldLabel || replace.isPending}
            cameraTitle={t('Scan new label')}
          />
          {oldLabel && (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <span className="font-mono">{oldLabel.tag_id}</span> <ArrowRightIcon className="size-3.5" /> new label
              (same size: {oldLabel.size}")
            </p>
          )}
        </CardContent>
      </Card>

      <ScanLog log={log} />
    </div>
  )
}

// ---- Register: scan many labels ----------------------------------------------------------------

function RegisterFlow({ defaults, setDefaults }: { defaults: Defaults; setDefaults: (p: Partial<Defaults>) => void }) {
  const create = labelsApi.useCreate()
  const [log, addLog] = useLog()
  const [value, setValue] = useState('')
  const ref = useRef<HTMLInputElement>(null)

  const onScan = async (tag: string) => {
    try {
      const label = await create.mutateAsync({
        tag_id: tag,
        size: defaults.size,
        color_mode: defaults.colorMode,
        station_id: defaults.stationId === AUTO ? null : defaults.stationId,
      })
      addLog(true, `Registered ${label.tag_id} (${label.size}")`, label.id)
    } catch (err) {
      addLog(false, `${tag}: ${getErrorMessage(err)}`)
    } finally {
      setValue('')
      ref.current?.focus()
    }
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t('Register new labels')}</CardTitle>
          <CardDescription>
            {t(
              'Scan labels one after another to add them to stock without assigning a product. To paste many tag IDs at once, use Labels → Register.',
            )}
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          <NewLabelDefaults defaults={defaults} setDefaults={setDefaults} />
          <ScanInput
            ref={ref}
            value={value}
            onChange={setValue}
            onScan={onScan}
            placeholder={t('Scan label tag ID')}
            autoFocus
            disabled={create.isPending}
            cameraTitle={t('Scan label')}
          />
        </CardContent>
      </Card>
      <ScanLog log={log} />
    </div>
  )
}

// ---- Shared ------------------------------------------------------------------------------------

function NewLabelDefaults({
  defaults,
  setDefaults,
}: {
  defaults: Defaults
  setDefaults: (p: Partial<Defaults>) => void
}) {
  const stations = useStationOptions()
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <div className="grid gap-1.5">
        <UiLabel htmlFor="def-size">{t('New label size')}</UiLabel>
        <Select value={defaults.size} onValueChange={(v) => setDefaults({ size: v })}>
          <SelectTrigger id="def-size" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {LABEL_SIZES.map((s) => (
              <SelectItem key={s} value={s}>
                {s}"
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="grid gap-1.5">
        <UiLabel htmlFor="def-color">{t('Colours')}</UiLabel>
        <Select value={defaults.colorMode} onValueChange={(v) => setDefaults({ colorMode: v as ColorMode })}>
          <SelectTrigger id="def-color" className="w-full">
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
      </div>
      <div className="grid gap-1.5">
        <UiLabel htmlFor="def-station">{t('Base station')}</UiLabel>
        <Select value={defaults.stationId} onValueChange={(v) => setDefaults({ stationId: v })}>
          <SelectTrigger id="def-station" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={AUTO}>{t('Automatic')}</SelectItem>
            {stations.data?.map((s) => (
              <SelectItem key={s.id} value={s.id}>
                {s.name} ({s.code})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  )
}

function StepDot({ n, done }: { n: number; done: boolean }) {
  return (
    <span
      className={cn(
        'flex size-6 items-center justify-center rounded-full text-xs font-semibold',
        done ? 'bg-emerald-500 text-white' : 'bg-primary text-primary-foreground',
      )}
    >
      {done ? <CheckCircle2Icon className="size-4" /> : n}
    </span>
  )
}

function ScanLog({ log }: { log: LogEntry[] }) {
  if (!log.length) return null
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-base">{t('This session')}</CardTitle>
        <Badge variant="outline">{t('{n} done', { n: log.filter((l) => l.ok).length })}</Badge>
      </CardHeader>
      <CardContent>
        <ul className="divide-y" aria-live="polite">
          {log.map((e) => (
            <li key={e.id} className="flex items-start gap-2 py-2 text-sm">
              {e.ok ? (
                <CheckCircle2Icon className="mt-0.5 size-4 shrink-0 text-emerald-600" />
              ) : (
                <XCircleIcon className="mt-0.5 size-4 shrink-0 text-destructive" />
              )}
              <span className="flex-1">{e.text}</span>
              {e.labelId && (
                <Link
                  to={`/labels?label=${e.labelId}`}
                  className="shrink-0 text-xs text-muted-foreground underline-offset-4 hover:underline"
                >
                  <RefreshCwIcon className="inline size-3" /> {t('Status')}
                </Link>
              )}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}
