import { FileUpIcon, Loader2Icon } from 'lucide-react'
import { useRef, useState } from 'react'
import { toast } from 'sonner'

import { SchedulePicker } from '@/components/common/schedule-picker'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useImportProducts } from '@/features/resources'
import { getErrorMessage } from '@/lib/api'
import { formatDateTime } from '@/lib/format'
import { defaultSchedule, scheduleToIso, type ScheduleValue } from '@/lib/schedule'
import type { ImportResult } from '@/lib/types'
import { t } from '@/i18n'

const SAMPLE_CSV =
  'sku,name,price,barcode,old_price,currency,unit,unit_price,category,origin,promo,url,description\n' +
  '400-1123,Organic Whole Milk 1L,2.49,4006381333931,,EUR,1 L,2.49 / L,Dairy,Germany,,,\n'

export function ProductImportDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        {open && <ImportForm onClose={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  )
}

function ImportForm({ onClose }: { onClose: () => void }) {
  const importer = useImportProducts()
  const [file, setFile] = useState<File | null>(null)
  const [result, setResult] = useState<ImportResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [when, setWhen] = useState<ScheduleValue>(defaultSchedule)
  const [whenError, setWhenError] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const downloadSample = () => {
    const url = URL.createObjectURL(new Blob([SAMPLE_CSV], { type: 'text/csv' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'products-template.csv'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1_000)
  }

  const submit = async () => {
    if (!file) return setError(t('Choose a CSV file'))
    setError(null)
    let applyAt: string | null
    try {
      applyAt = scheduleToIso(when)
      setWhenError(null)
    } catch (err) {
      return setWhenError((err as Error).message)
    }
    try {
      const res = await importer.mutateAsync({ file, applyAt })
      setResult(res)
      toast.success(
        res.scheduled
          ? t('Import done: {scheduled} change(s) scheduled for {applyAt}', {
              scheduled: res.scheduled,
              applyAt: formatDateTime(applyAt),
            })
          : t('Import done: {created} created, {updated} updated', { created: res.created, updated: res.updated }),
      )
    } catch (err) {
      setError(getErrorMessage(err))
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>{t('Import products')}</DialogTitle>
        <DialogDescription>
          CSV with the columns <code>sku</code>, <code>name</code> and <code>price</code> (others optional). Rows are
          matched by SKU: existing products are updated and their labels re-sent.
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

      <div className="grid gap-2">
        <p className="text-sm font-medium">{t('When should changed prices go live?')}</p>
        <SchedulePicker
          id="import-when"
          value={when}
          onChange={setWhen}
          nowLabel={t('Now')}
          laterLabel={t('Schedule')}
          error={whenError}
        />
        {when.mode === 'later' && (
          <p className="text-xs text-muted-foreground">
            {t('New products are created right away. Changes to existing products wait until the chosen time.')}
          </p>
        )}
      </div>

      {result && (
        <div className="space-y-2 rounded-lg bg-muted/40 p-3 text-sm">
          <p>
            {t('{created} created, {updated} updated, {unchanged} unchanged', {
              created: result.created,
              updated: result.updated,
              unchanged: result.unchanged,
            })}
            {result.scheduled > 0 && `, ${t('{n} scheduled', { n: result.scheduled })}`}
            {' · '}
            {t('{n} label update(s) queued', { n: result.labels_queued })}
          </p>
          {result.errors.length > 0 && (
            <ul className="max-h-32 list-disc overflow-y-auto pl-5 text-destructive">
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
        <Button variant="outline" onClick={() => onClose()} disabled={importer.isPending}>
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
