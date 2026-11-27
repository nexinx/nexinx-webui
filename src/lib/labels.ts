import type { JobStatus, LabelStatus, RackStatus } from './types'
import { tk } from '@/i18n'

export const STATUS_LABELS: Record<RackStatus, string> = {
  active: tk('Active'),
  maintenance: tk('Maintenance'),
  offline: tk('Offline'),
}

export const LABEL_STATUS_LABELS: Record<LabelStatus, string> = {
  unbound: tk('Not assigned'),
  pending: tk('Updating'),
  synced: tk('Up to date'),
  failed: tk('Failed'),
}

export const JOB_STATUS_LABELS: Record<JobStatus, string> = {
  queued: tk('Queued'),
  sent: tk('Sent'),
  success: tk('Delivered'),
  failed: tk('Failed'),
  cancelled: tk('Cancelled'),
}

export const JOB_REASON_LABELS: Record<string, string> = {
  bind: tk('Assigned'),
  unbind: tk('Unassigned'),
  replace: tk('Replaced'),
  product_update: tk('Product changed'),
  template_update: tk('Template changed'),
  scheduled: tk('Scheduled change'),
  manual: tk('Manual'),
}

export const LABEL_SIZES = ['1.54', '2.13', '2.66', '2.9', '3.5', '4.2', '4.3', '5.8', '7.5', '10.1', '12.5'] as const
