import type { JobStatus, LabelStatus, RackStatus } from './types'

export const STATUS_LABELS: Record<RackStatus, string> = {
  active: 'Active',
  maintenance: 'Maintenance',
  offline: 'Offline',
}

export const LABEL_STATUS_LABELS: Record<LabelStatus, string> = {
  unbound: 'Not assigned',
  pending: 'Updating',
  synced: 'Up to date',
  failed: 'Failed',
}

export const JOB_STATUS_LABELS: Record<JobStatus, string> = {
  queued: 'Queued',
  sent: 'Sent',
  success: 'Delivered',
  failed: 'Failed',
  cancelled: 'Cancelled',
}

export const JOB_REASON_LABELS: Record<string, string> = {
  bind: 'Assigned',
  unbind: 'Unassigned',
  replace: 'Replaced',
  product_update: 'Product changed',
  template_update: 'Template changed',
  scheduled: 'Scheduled change',
  manual: 'Manual',
}

export const LABEL_SIZES = ['1.54', '2.13', '2.66', '2.9', '4.2', '5.8', '7.5'] as const
