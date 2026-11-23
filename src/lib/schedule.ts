import { t, tk } from '@/i18n'

export interface ScheduleValue {
  mode: 'now' | 'later'
  /** Local date-time as used by <input type="datetime-local">, e.g. 2026-11-24T07:00 */
  at: string
}

const pad = (n: number) => String(n).padStart(2, '0')

/** Date -> value for <input type="datetime-local"> (local time, minutes precision). */
export function toLocalInput(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** hh:00 local time, `daysAhead` days from today (0 = today). */
export function atHour(hour: number, daysAhead: number): Date {
  const d = new Date()
  d.setDate(d.getDate() + daysAhead)
  d.setHours(hour, 0, 0, 0)
  return d
}

export function nextMonday(hour: number): Date {
  const d = atHour(hour, 0)
  d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7))
  return d
}

export const defaultSchedule = (): ScheduleValue => ({ mode: 'now', at: toLocalInput(atHour(7, 1)) })

/** The ISO time to send to the API, or null for "now". Throws a user-facing message when invalid. */
export function scheduleToIso(value: ScheduleValue): string | null {
  if (value.mode === 'now') return null
  const d = new Date(value.at)
  if (!value.at || Number.isNaN(d.getTime())) throw new Error(t('Choose a date and time'))
  if (d.getTime() <= Date.now() + 60_000) throw new Error(t('Choose a time in the future'))
  return d.toISOString()
}

export const SCHEDULE_PRESETS: { label: string; get: () => Date }[] = [
  { label: tk('Tonight 22:00'), get: () => atHour(22, 0) },
  { label: tk('Tomorrow 07:00'), get: () => atHour(7, 1) },
  { label: tk('Monday 07:00'), get: () => nextMonday(7) },
]
