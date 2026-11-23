import { Loader2Icon } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { Field } from '@/components/common/field'
import { ScanInput } from '@/components/common/scan-input'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { labelsApi, useBulkRegister, useStationOptions } from '@/features/resources'
import { getErrorMessage } from '@/lib/api'
import { LABEL_SIZES } from '@/lib/labels'
import type { ColorMode, Label } from '@/lib/types'
import { COLOR_MODE_LABELS } from '@/pages/templates/ink'
import { t } from '@/i18n'

const AUTO = 'auto'

function LabelSettings({
  size,
  setSize,
  colorMode,
  setColorMode,
  stationId,
  setStationId,
  idPrefix,
}: {
  size: string
  setSize: (v: string) => void
  colorMode: ColorMode
  setColorMode: (v: ColorMode) => void
  stationId: string
  setStationId: (v: string) => void
  idPrefix: string
}) {
  const stations = useStationOptions()
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <Field label={t('Display size')} htmlFor={`${idPrefix}-size`}>
        <Select value={size} onValueChange={setSize}>
          <SelectTrigger id={`${idPrefix}-size`} className="w-full">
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
      <Field label={t('Colours')} htmlFor={`${idPrefix}-color`}>
        <Select value={colorMode} onValueChange={(v) => setColorMode(v as ColorMode)}>
          <SelectTrigger id={`${idPrefix}-color`} className="w-full">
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
      <Field label={t('Base station')} htmlFor={`${idPrefix}-station`}>
        <Select value={stationId} onValueChange={setStationId}>
          <SelectTrigger id={`${idPrefix}-station`} className="w-full">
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
      </Field>
    </div>
  )
}

export function LabelRegisterDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        {open && <RegisterForm onClose={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  )
}

function RegisterForm({ onClose }: { onClose: () => void }) {
  const create = labelsApi.useCreate()
  const bulk = useBulkRegister()
  const [tab, setTab] = useState('one')
  const [tag, setTag] = useState('')
  const [list, setList] = useState('')
  const [size, setSize] = useState('2.9')
  const [colorMode, setColorMode] = useState<ColorMode>('bwr')
  const [stationId, setStationId] = useState(AUTO)
  const [error, setError] = useState<string | null>(null)

  const station = stationId === AUTO ? null : stationId
  const busy = create.isPending || bulk.isPending

  const registerOne = async (value = tag) => {
    if (!value.trim()) return setError(t('Enter or scan a tag ID'))
    try {
      const label = await create.mutateAsync({ tag_id: value, size, color_mode: colorMode, station_id: station })
      toast.success(t('Registered {tag}', { tag: label.tag_id }))
      setTag('')
      setError(null)
    } catch (err) {
      setError(getErrorMessage(err))
    }
  }

  const registerMany = async () => {
    const tags = list
      .split(/[\s,;]+/)
      .map((t) => t.trim())
      .filter(Boolean)
    if (!tags.length) return setError(t('Paste at least one tag ID'))
    if (tags.length > 500) return setError(t('At most 500 tag IDs at a time'))
    try {
      const res = await bulk.mutateAsync({ tag_ids: tags, size, color_mode: colorMode, station_id: station })
      const parts = [`${res.created.length} registered`]
      if (res.skipped.length) parts.push(t('{n} already existed', { n: res.skipped.length }))
      if (res.invalid.length) parts.push(`${res.invalid.length} invalid`)
      toast.success(parts.join(', '))
      if (res.invalid.length) {
        setList(res.invalid.join('\n'))
        setError(t('These are not valid tag IDs: {items}', { items: res.invalid.slice(0, 5).join(', ') }))
      } else {
        onClose()
      }
    } catch (err) {
      setError(getErrorMessage(err))
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>{t('Register labels')}</DialogTitle>
        <DialogDescription>
          {t('Add ePaper labels by the tag ID printed on their back. Assign products later, or use Scan to do both.')}
        </DialogDescription>
      </DialogHeader>
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="one">{t('Scan / type')}</TabsTrigger>
          <TabsTrigger value="many">{t('Paste a list')}</TabsTrigger>
        </TabsList>
        <div className="mt-4 grid gap-4">
          <LabelSettings
            idPrefix="reg"
            size={size}
            setSize={setSize}
            colorMode={colorMode}
            setColorMode={setColorMode}
            stationId={stationId}
            setStationId={setStationId}
          />
          <TabsContent value="one" className="mt-0">
            <Field
              label={t('Tag ID')}
              htmlFor="reg-tag"
              hint={t('Press Enter (or scan) to register and continue with the next.')}
            >
              <ScanInput
                id="reg-tag"
                value={tag}
                onChange={setTag}
                onScan={(v) => void registerOne(v)}
                placeholder={t('e.g. 4F00000F2EDE')}
                autoFocus
                disabled={busy}
              />
            </Field>
          </TabsContent>
          <TabsContent value="many" className="mt-0">
            <Field
              label={t('Tag IDs')}
              htmlFor="reg-list"
              hint={t('One per line, or separated by commas or spaces. Up to 500.')}
            >
              <Textarea
                id="reg-list"
                rows={7}
                value={list}
                onChange={(e) => setList(e.target.value)}
                className="font-mono"
                placeholder={'4F00000F2EDE\n4F00000F2EDF\n4F00000F2EE0'}
              />
            </Field>
          </TabsContent>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
        </div>
      </Tabs>
      <DialogFooter>
        <Button variant="outline" onClick={() => onClose()} disabled={busy}>
          Close
        </Button>
        <Button onClick={() => (tab === 'one' ? registerOne() : registerMany())} disabled={busy}>
          {busy && <Loader2Icon className="animate-spin" />}
          Register
        </Button>
      </DialogFooter>
    </>
  )
}

export function LabelEditDialog({
  open,
  onOpenChange,
  label,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  label: Label | null
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        {open && <EditForm label={label} onClose={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  )
}

function EditForm({ label, onClose }: { label: Label | null; onClose: () => void }) {
  const update = labelsApi.useUpdate()
  const [size, setSize] = useState(label?.size ?? '2.9')
  const [colorMode, setColorMode] = useState<ColorMode>(label?.color_mode ?? 'bwr')
  const [stationId, setStationId] = useState(label?.station_id ?? AUTO)
  const [notes, setNotes] = useState(label?.notes ?? '')
  const [error, setError] = useState<string | null>(null)

  const save = async () => {
    if (!label) return
    try {
      await update.mutateAsync({
        id: label.id,
        data: {
          size,
          color_mode: colorMode,
          station_id: stationId === AUTO ? null : stationId,
          notes: notes.trim() || null,
        },
      })
      toast.success(t('Label updated'))
      onClose()
    } catch (err) {
      setError(getErrorMessage(err))
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>{t('Edit label')}</DialogTitle>
        <DialogDescription className="font-mono">{label?.tag_id}</DialogDescription>
      </DialogHeader>
      <div className="grid gap-4">
        <LabelSettings
          idPrefix="edit"
          size={size}
          setSize={setSize}
          colorMode={colorMode}
          setColorMode={setColorMode}
          stationId={stationId}
          setStationId={setStationId}
        />
        <Field label={t('Notes')} htmlFor="edit-notes" hint={t('Optional')}>
          <Textarea id="edit-notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={() => onClose()} disabled={update.isPending}>
          Cancel
        </Button>
        <Button onClick={save} disabled={update.isPending}>
          {update.isPending && <Loader2Icon className="animate-spin" />}
          {t('Save changes')}
        </Button>
      </DialogFooter>
    </>
  )
}
