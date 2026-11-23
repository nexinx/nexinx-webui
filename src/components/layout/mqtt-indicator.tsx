import { RadioTowerIcon } from 'lucide-react'
import { Link } from 'react-router-dom'

import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useMqttStatus } from '@/features/resources'
import { cn } from '@/lib/utils'
import { t } from '@/i18n'

/** Header dot showing whether label updates can reach the base stations. */
export function MqttIndicator() {
  const { data } = useMqttStatus()
  if (!data) return null
  const ok = data.worker_running && data.connected
  const text = ok
    ? t('MQTT connected ({broker})', { broker: data.broker ?? '' })
    : data.worker_running
      ? t('MQTT not connected: {reason}', { reason: t(data.last_error ?? data.broker ?? '') })
      : t('ESL worker is not running; labels are not being updated')
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Link
          to="/stations"
          className="relative flex size-9 items-center justify-center rounded-md hover:bg-accent"
          aria-label={text}
        >
          <RadioTowerIcon className="size-4" />
          <span
            className={cn(
              'absolute top-2 right-2 size-2 rounded-full ring-2 ring-background',
              ok ? 'bg-emerald-500' : 'animate-pulse bg-amber-500',
            )}
          />
        </Link>
      </TooltipTrigger>
      <TooltipContent>{text}</TooltipContent>
    </Tooltip>
  )
}
