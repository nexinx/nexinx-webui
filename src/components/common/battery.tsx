import { BatteryFullIcon, BatteryLowIcon, BatteryMediumIcon, BatteryWarningIcon } from 'lucide-react'

import { cn } from '@/lib/utils'
import { t } from '@/i18n'

/** Same threshold as the API's ESL_LOW_BATTERY_VOLTS (coin cells start near 3.0 V). */
export const LOW_BATTERY_VOLTS = 2.5

const LEVELS = [
  { min: 2.8, icon: BatteryFullIcon, className: 'text-emerald-600 dark:text-emerald-400', label: 'Good' },
  { min: 2.65, icon: BatteryMediumIcon, className: 'text-emerald-600 dark:text-emerald-400', label: 'OK' },
  {
    min: LOW_BATTERY_VOLTS,
    icon: BatteryLowIcon,
    className: 'text-amber-600 dark:text-amber-400',
    label: 'Getting low',
  },
  { min: 0, icon: BatteryWarningIcon, className: 'text-red-600 dark:text-red-400', label: 'Low: replace soon' },
] as const

export const batteryLevel = (volts: number) => LEVELS.find((l) => volts >= l.min)!

/** Battery voltage as reported with the label's last update, e.g. "🔋 2.9 V". Nothing when unknown. */
export function BatteryLevel({
  volts,
  showText = true,
  className,
}: {
  volts: number | null
  showText?: boolean
  className?: string
}) {
  if (volts == null) return null
  const level = batteryLevel(volts)
  const Icon = level.icon
  return (
    <span
      className={cn('inline-flex items-center gap-1 text-xs tabular-nums', level.className, className)}
      title={t('Battery {volts} V: {state}', { volts: volts.toFixed(1), state: t(level.label) })}
    >
      <Icon className="size-4" aria-hidden />
      {showText && `${volts.toFixed(1)} V`}
    </span>
  )
}

/** Radio signal between base station and label, from the RF power in dBm. */
export const signalQuality = (dbm: number) => (dbm >= -70 ? 'Good' : dbm >= -85 ? 'Fair' : 'Weak')
