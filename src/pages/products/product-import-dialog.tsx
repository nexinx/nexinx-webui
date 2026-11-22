import { FileUpIcon, Loader2Icon } from 'lucide-react'
import { useRef, useState } from 'react'
import { toast } from 'sonner'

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
import type { ImportResult } from '@/lib/types'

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
    if (!file) return setError('Choose a CSV file')
    setError(null)
    try {
      const res = await importer.mutateAsync(file)
      setResult(res)
      toast.success(`Import done: ${res.created} created, ${res.updated} updated`)
    } catch (err) {
      setError(getErrorMessage(err))
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>Import products</DialogTitle>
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
          'Click to choose a .csv file (max 5 MB)'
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
        Download a template CSV
      </button>

      {result && (
        <div className="space-y-2 rounded-lg bg-muted/40 p-3 text-sm">
          <p>
            <strong>{result.created}</strong> created, <strong>{result.updated}</strong> updated,{' '}
            <strong>{result.unchanged}</strong> unchanged · <strong>{result.labels_queued}</strong> label update(s)
            queued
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
          {result ? 'Done' : 'Cancel'}
        </Button>
        <Button onClick={submit} disabled={!file || importer.isPending}>
          {importer.isPending && <Loader2Icon className="animate-spin" />}
          Import
        </Button>
      </DialogFooter>
    </>
  )
}
