import { Loader2Icon } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { Field } from '@/components/common/field'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { stationsApi, useOptions } from '@/features/resources'
import { getErrorMessage } from '@/lib/api'
import type { Station } from '@/lib/types'
import { t } from '@/i18n'

const NONE = 'none'

export function StationFormDialog({
  open,
  onOpenChange,
  station,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  station: Station | null
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        {open && <StationForm station={station} onClose={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  )
}

function StationForm({ station, onClose }: { station: Station | null; onClose: () => void }) {
  const create = stationsApi.useCreate()
  const update = stationsApi.useUpdate()
  const areas = useOptions('areas')
  const [code, setCode] = useState(station?.code ?? '')
  const [name, setName] = useState(station?.name ?? '')
  const [areaId, setAreaId] = useState(station?.area_id ?? NONE)
  const [enabled, setEnabled] = useState(station?.is_enabled ?? true)
  const [notes, setNotes] = useState(station?.notes ?? '')
  const [error, setError] = useState<string | null>(null)

  const busy = create.isPending || update.isPending

  const save = async () => {
    if (!station && !/^[A-Za-z0-9_-]{1,64}$/.test(code.trim()))
      return setError(t('Enter the station ID, e.g. 028134E3C02B'))
    if (!name.trim()) return setError(t('Name is required'))
    const data = {
      name: name.trim(),
      area_id: areaId === NONE ? null : areaId,
      is_enabled: enabled,
      notes: notes.trim() || null,
    }
    try {
      if (station) await update.mutateAsync({ id: station.id, data })
      else await create.mutateAsync({ ...data, code: code.trim() })
      toast.success(station ? t('Base station saved') : t('Base station added'))
      onClose()
    } catch (err) {
      setError(getErrorMessage(err))
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>{station ? t('Edit base station') : t('Add base station')}</DialogTitle>
        <DialogDescription>
          {t('Stations also appear here automatically when they first connect to the MQTT broker.')}
        </DialogDescription>
      </DialogHeader>
      <div className="grid gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('Station ID')} htmlFor="st-code" hint={t('As used in MQTT topics')}>
            <Input
              id="st-code"
              value={station?.code ?? code}
              onChange={(e) => setCode(e.target.value)}
              disabled={!!station}
              className="font-mono uppercase"
              placeholder="028134E3C02B"
            />
          </Field>
          <Field label={t('Name')} htmlFor="st-name">
            <Input
              id="st-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t('Front of store')}
            />
          </Field>
        </div>
        <Field
          label={t('Area')}
          htmlFor="st-area"
          hint={t('Labels on racks in this area use this station automatically')}
        >
          <Select value={areaId} onValueChange={setAreaId}>
            <SelectTrigger id="st-area" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NONE}>{t('No area')}</SelectItem>
              {areas.data?.map((a) => (
                <SelectItem key={a.id} value={a.id}>
                  {a.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <label className="flex items-center justify-between gap-4 rounded-lg border p-3 text-sm">
          <span>
            <span className="font-medium">{t('Enabled')}</span>
            <span className="block text-muted-foreground">{t('Disabled stations receive no label updates.')}</span>
          </span>
          <Switch checked={enabled} onCheckedChange={setEnabled} />
        </label>
        <Field label={t('Notes')} htmlFor="st-notes" hint={t('Optional')}>
          <Textarea id="st-notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={() => onClose()} disabled={busy}>
          Cancel
        </Button>
        <Button onClick={save} disabled={busy}>
          {busy && <Loader2Icon className="animate-spin" />}
          {station ? t('Save changes') : t('Add station')}
        </Button>
      </DialogFooter>
    </>
  )
}
