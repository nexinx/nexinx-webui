import { ImageOffIcon, Loader2Icon, PackageIcon, PencilIcon, SendIcon, UnlinkIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { toast } from 'sonner'

import { JobStatusBadge, LabelStatusBadge } from '@/components/common/badges'
import { BatteryLevel, batteryLevel, signalQuality } from '@/components/common/battery'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { labelsApi, useImageUrl, useLabelJobs, usePushLabel, useUnbindLabel } from '@/features/resources'
import { getErrorMessage } from '@/lib/api'
import { formatDateTime, formatLocation, formatPrice, timeAgo } from '@/lib/format'
import { JOB_REASON_LABELS } from '@/lib/labels'
import type { Label } from '@/lib/types'
import { COLOR_MODE_LABELS } from '@/pages/templates/ink'
import { t } from '@/i18n'

export function LabelDetailsSheet({
  labelId,
  onOpenChange,
  manage,
  onAssign,
  onEdit,
}: {
  labelId: string | null
  onOpenChange: (open: boolean) => void
  manage: boolean
  onAssign: (label: Label) => void
  onEdit: (label: Label) => void
}) {
  const { data: label, isLoading } = labelsApi.useOne(labelId ?? undefined, {
    refetchInterval: (l) => (l?.status === 'pending' ? 3_000 : false),
  })
  const jobs = useLabelJobs(labelId ?? undefined)
  const preview = useImageUrl(labelId ? `/labels/${labelId}/preview.png` : null, label?.updated_at)
  const push = usePushLabel()
  const unbind = useUnbindLabel()

  const doPush = async () => {
    if (!label) return
    try {
      await push.mutateAsync(label.id)
      toast.success(t('Update queued'))
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const doUnbind = async () => {
    if (!label) return
    try {
      await unbind.mutateAsync({ id: label.id })
      toast.success(t('Label {tag_id} unassigned', { tag_id: label.tag_id }))
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  return (
    <Sheet open={!!labelId} onOpenChange={onOpenChange}>
      <SheetContent className="w-full gap-0 overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle className="font-mono">{label?.tag_id ?? 'Label'}</SheetTitle>
          <SheetDescription>
            {label ? `${label.size}" · ${t(COLOR_MODE_LABELS[label.color_mode])}` : t('Loading…')}
          </SheetDescription>
        </SheetHeader>

        {isLoading || !label ? (
          <div className="space-y-3 p-4">
            <Skeleton className="h-40 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        ) : (
          <div className="space-y-5 px-4 pb-6">
            <div className="flex items-center justify-center rounded-xl bg-[#2b2b2e] p-4">
              {preview.data ? (
                <img
                  src={preview.data}
                  alt={t('What label {tag_id} shows', { tag_id: label.tag_id })}
                  className="max-h-64 w-full rounded-sm object-contain [image-rendering:pixelated]"
                />
              ) : preview.isError ? (
                <div className="flex flex-col items-center gap-2 py-8 text-center text-sm text-white/70">
                  <ImageOffIcon className="size-6" />
                  {getErrorMessage(preview.error)}
                </div>
              ) : (
                <Loader2Icon className="my-10 size-6 animate-spin text-white/70" />
              )}
            </div>

            <div className="flex items-center justify-between">
              <LabelStatusBadge status={label.status} />
              <span className="text-xs text-muted-foreground">
                {label.last_synced_at
                  ? t('Last delivered {last_synced_at}', { last_synced_at: timeAgo(label.last_synced_at) })
                  : t('Never delivered')}
              </span>
            </div>
            {label.last_error && (
              <p className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">{label.last_error}</p>
            )}

            {manage && (
              <div className="grid grid-cols-2 gap-2">
                <Button variant="outline" onClick={() => onAssign(label)}>
                  <PackageIcon /> {label.product ? t('Change product') : t('Assign product')}
                </Button>
                <Button variant="outline" onClick={doPush} disabled={push.isPending}>
                  {push.isPending ? <Loader2Icon className="animate-spin" /> : <SendIcon />} Send again
                </Button>
                <Button variant="outline" onClick={() => onEdit(label)}>
                  <PencilIcon /> {t('Edit')}
                </Button>
                <Button variant="outline" onClick={doUnbind} disabled={!label.product || unbind.isPending}>
                  <UnlinkIcon /> {t('Unassign')}
                </Button>
              </div>
            )}

            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
              <Row term={t('Product')}>
                {label.product ? (
                  <>
                    {label.product.name}{' '}
                    <span className="text-muted-foreground">
                      ({formatPrice(label.product.price, label.product.currency)})
                    </span>
                  </>
                ) : (
                  <span className="text-muted-foreground">{t('Not assigned')}</span>
                )}
              </Row>
              <Row term={t('Template')}>
                {label.template?.name ?? <span className="text-muted-foreground">{t('Automatic')}</span>}
              </Row>
              <Row term={t('Location')}>{formatLocation(label)}</Row>
              <Row term={t('Base station')}>
                {label.station ? (
                  `${label.station.name} (${label.station.code})`
                ) : (
                  <span className="text-muted-foreground">{t('Automatic')}</span>
                )}
              </Row>
              {label.battery_voltage !== null && (
                <Row term={t('Battery')}>
                  <BatteryLevel volts={label.battery_voltage} />{' '}
                  <span className="text-muted-foreground">({t(batteryLevel(label.battery_voltage).label)})</span>
                </Row>
              )}
              {label.temperature !== null && <Row term={t('Temperature')}>{label.temperature} °C</Row>}
              {label.rf_power !== null && (
                <Row term={t('Signal')}>
                  {label.rf_power} dBm{' '}
                  <span className="text-muted-foreground">({t(signalQuality(label.rf_power))})</span>
                </Row>
              )}
              <Row term={t('Health reported')}>
                {label.status_reported_at ? (
                  timeAgo(label.status_reported_at)
                ) : (
                  <span className="text-muted-foreground">{t('Not yet. Reported with the next update.')}</span>
                )}
              </Row>
              <Row term={t('Last sent')}>{formatDateTime(label.last_pushed_at)}</Row>
              <Row term={t('Registered')}>{formatDateTime(label.created_at)}</Row>
              {label.notes && <Row term={t('Notes')}>{label.notes}</Row>}
            </dl>

            <Separator />
            <div>
              <h3 className="mb-2 text-sm font-medium">{t('Update history')}</h3>
              {!jobs.data?.length ? (
                <p className="text-sm text-muted-foreground">{t('No updates yet.')}</p>
              ) : (
                <ul className="divide-y text-sm">
                  {jobs.data.map((j) => (
                    <li key={j.id} className="space-y-1 py-2">
                      <div className="flex items-center justify-between gap-2">
                        <span>
                          {t(JOB_REASON_LABELS[j.reason]) ?? j.reason}
                          {j.attempts > 1 && <span className="text-muted-foreground"> · {j.attempts} attempts</span>}
                        </span>
                        <JobStatusBadge status={j.status} />
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {formatDateTime(j.created_at)}
                        {j.station_code && ` · via ${j.station_code}`}
                        {j.token !== null && ` · token ${j.token}`}
                      </div>
                      {j.error && j.status !== 'success' && <div className="text-xs text-destructive">{j.error}</div>}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  )
}

function Row({ term, children }: { term: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-muted-foreground">{t(term)}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </>
  )
}
