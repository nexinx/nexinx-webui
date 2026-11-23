import { FileUpIcon, Loader2Icon } from 'lucide-react'
import { useRef, useState } from 'react'
import { toast } from 'sonner'

import { Field } from '@/components/common/field'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useImportLabels, useStationOptions } from '@/features/resources'
import { getErrorMessage } from '@/lib/api'
import { LABEL_SIZES } from '@/lib/labels'
import { loadPref } from '@/lib/storage'
import type { ColorMode, LabelImportResult } from '@/lib/types'
import { COLOR_MODE_LABELS } from '@/pages/templates/ink'
import { t } from '@/i18n'

const AUTO = 'auto'

const SAMPLE_CSV =
  'tag_id,size,color,product,rack,level,slot,station,notes\n' +
  '4F00000F2E01,2.9,bwr,400-1123,DAIRY-01,1,1,,\n' +
  '4F00000F2E02,2.9,bwr,4006381333931,DAIRY-01,1,2,,\n' +
  '4F00000F2E03,,,,,,,,spare label\n'

export function LabelImportDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-xl">
        {open && <ImportForm onClose={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  )
}

function ImportForm({ onClose }: { onClose: () => void }) {
  const importer = useImportLabels()
  const stations = useStationOptions()
  const saved = loadPref<{ size?: string; colorMode?: ColorMode }>('scan-defaults', {})
  const [file, setFile] = useState<File | null>(null)
  const [size, setSize] = useState(saved.size ?? '2.9')
  const [colorMode, setColorMode] = useState<ColorMode>(saved.colorMode ?? 'bwr')
  const [stationId, setStationId] = useState(AUTO)
  const [push, setPush] = useState(true)
  const [result, setResult] = useState<LabelImportResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const downloadSample = () => {
    const url = URL.createObjectURL(new Blob([SAMPLE_CSV], { type: 'text/csv' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'labels-template.csv'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1_000)
  }

  const submit = async () => {
    if (!file) return setError(t('Choose a CSV file'))
    setError(null)
    try {
      const res = await importer.mutateAsync({
        file,
        size,
        colorMode,
        stationId: stationId === AUTO ? null : stationId,
        push,
      })
      setResult(res)
      toast.success(
        t('Import done: {created} new, {assigned} assigned', { created: res.created, assigned: res.assigned }),
      )
    } catch (err) {
      setError(getErrorMessage(err))
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>{t('Import labels')}</DialogTitle>
        <DialogDescription>
          Register many labels at once and, optionally, assign products and rack slots. Only <code>tag_id</code> is
          required; other columns: <code>size</code>, <code>color</code>, <code>product</code> (SKU or barcode),{' '}
          <code>rack</code> (code), <code>level</code>, <code>slot</code>, <code>station</code> (code),{' '}
          <code>notes</code>. Existing labels are updated; empty cells keep current values.
        </DialogDescription>
      </DialogHeader>

      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="flex flex-col items-center gap-2 rounded-lg border border-dashed p-8 text-sm text-muted-foreground transition-colors hover:bg-muted/40"
      >
        <FileUpIcon className="size-6" />
        {file ? (
          <span className="font-medium text-foreground">{file.name}</span>
        ) : (
          t('Click to choose a .csv file (max 5 MB)')
        )}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept=".csv,text/csv"
        className="hidden"
        onChange={(e) => {
          setFile(e.target.files?.[0] ?? null)
          setResult(null)
        }}
      />
      <button type="button" onClick={downloadSample} className="text-left text-sm underline underline-offset-4">
        {t('Download a template CSV')}
      </button>

      <div className="grid gap-3 sm:grid-cols-3">
        <Field label={t('Size for new labels')} htmlFor="li-size">
          <Select value={size} onValueChange={setSize}>
            <SelectTrigger id="li-size" className="w-full">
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
        </Field>
        <Field label={t('Colours')} htmlFor="li-color">
          <Select value={colorMode} onValueChange={(v) => setColorMode(v as ColorMode)}>
            <SelectTrigger id="li-color" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {(Object.keys(COLOR_MODE_LABELS) as ColorMode[]).map((c) => (
                <SelectItem key={c} value={c}>
                  {t(COLOR_MODE_LABELS[c])}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field label={t('Base station')} htmlFor="li-station">
          <Select value={stationId} onValueChange={setStationId}>
            <SelectTrigger id="li-station" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={AUTO}>{t('Automatic')}</SelectItem>
              {stations.data?.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      </div>
      <p className="-mt-2 text-xs text-muted-foreground">{t('Used for rows that leave these columns empty.')}</p>

      <label className="flex items-center gap-2 text-sm">
        <Checkbox checked={push} onCheckedChange={(v) => setPush(v === true)} />
        {t('Send the product image to assigned labels right away')}
      </label>

      {result && (
        <div className="space-y-2 rounded-lg bg-muted/40 p-3 text-sm">
          <p>
            {t(
              '{created} new, {updated} updated, {unchanged} unchanged · {assigned} assigned to a product · {queued} label update(s) queued',
              {
                created: result.created,
                updated: result.updated,
                unchanged: result.unchanged,
                assigned: result.assigned,
                queued: result.labels_queued,
              },
            )}
          </p>
          {result.errors.length > 0 && (
            <ul className="max-h-36 list-disc overflow-y-auto pl-5 text-destructive">
              {result.errors.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          )}
        </div>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={importer.isPending}>
          {result ? t('Done') : t('Cancel')}
        </Button>
        <Button onClick={submit} disabled={!file || importer.isPending}>
          {importer.isPending && <Loader2Icon className="animate-spin" />}
          Import
        </Button>
      </DialogFooter>
    </>
  )
}
