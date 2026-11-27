export type UserRole = 'superadmin' | 'admin' | 'manager' | 'viewer'
export type RackStatus = 'active' | 'maintenance' | 'offline'
export type ColorMode = 'bw' | 'bwr' | 'bwy'
export type Orientation = 'landscape' | 'portrait'
export type InkColor = 'black' | 'white' | 'red' | 'yellow'

export interface Page<T> {
  items: T[]
  total: number
  page: number
  page_size: number
  pages: number
}

export interface User {
  id: string
  email: string
  full_name: string
  role: UserRole
  is_active: boolean
  is_approved: boolean
  locked_at: string | null
  last_login_at: string | null
  created_at: string
  updated_at: string
}

export interface TokenResponse {
  access_token: string
  token_type: string
  expires_in: number
  user: User
}

export interface Area {
  id: string
  name: string
  code: string
  location: string | null
  description: string | null
  rack_count: number
  created_at: string
  updated_at: string
}

export interface RefItem {
  id: string
  name: string
}

export interface Rack {
  id: string
  name: string
  code: string
  area_id: string
  default_template_id: string | null
  levels: number
  slots_per_level: number
  capacity: number
  status: RackStatus
  description: string | null
  area: RefItem
  default_template: RefItem | null
  created_at: string
  updated_at: string
}

export type ElementType = 'text' | 'price' | 'barcode' | 'qrcode' | 'rect' | 'line' | 'image'

export interface TemplateElement {
  id: string
  type: ElementType
  x: number
  y: number
  width: number
  height: number
  content: string
  font_size: number
  font_weight: 'normal' | 'bold'
  /** Missing on templates saved before italic existed. */
  font_style?: 'normal' | 'italic'
  align: 'left' | 'center' | 'right'
  color: InkColor
  fill: InkColor | 'none'
}

export interface Template {
  id: string
  name: string
  description: string | null
  size: string
  width: number
  height: number
  color_mode: ColorMode
  orientation: Orientation
  elements: TemplateElement[]
  is_active: boolean
  /** Used for labels of this size without their own template or a rack default. */
  is_default: boolean
  rack_count: number
  created_at: string
  updated_at: string
}

export interface DisplaySize {
  size: string
  width: number
  height: number
}

export interface CountItem {
  label: string
  value: number
}

export interface Activity {
  id: string
  action: string
  entity_type: string
  entity_id: string | null
  summary: string
  created_at: string
  user: { id: string; full_name: string; email: string } | null
}

export type LabelStatus = 'unbound' | 'pending' | 'synced' | 'failed'
export type JobStatus = 'queued' | 'sent' | 'success' | 'failed' | 'cancelled'

export interface Product {
  id: string
  sku: string
  barcode: string | null
  name: string
  description: string | null
  price: string
  old_price: string | null
  currency: string
  unit: string | null
  unit_price: string | null
  category: string | null
  origin: string | null
  promo: string | null
  url: string | null
  extra: Record<string, string | number>
  /** Relative paths of product images (first = main image); files are served from /media/<path>. */
  images: string[]
  label_count: number
  pending_changes: number
  next_change_at: string | null
  created_at: string
  updated_at: string
}

export interface StationRef {
  id: string
  code: string
  name: string
}

export interface RackRef {
  id: string
  name: string
  code: string
  levels: number
  slots_per_level: number
}

export interface Label {
  id: string
  tag_id: string
  size: string
  color_mode: ColorMode
  status: LabelStatus
  product_id: string | null
  template_id: string | null
  station_id: string | null
  rack_id: string | null
  level: number | null
  slot: number | null
  notes: string | null
  /** Reported with the answer to the last update (never polled). */
  battery_voltage: number | null
  temperature: number | null
  rf_power: number | null
  status_reported_at: string | null
  last_pushed_at: string | null
  last_synced_at: string | null
  last_error: string | null
  product: Pick<Product, 'id' | 'sku' | 'name' | 'barcode' | 'price' | 'currency'> | null
  template: RefItem | null
  station: StationRef | null
  rack: RackRef | null
  created_at: string
  updated_at: string
}

export interface Station {
  id: string
  code: string
  name: string
  area_id: string | null
  area: RefItem | null
  is_enabled: boolean
  notes: string | null
  last_seen_at: string | null
  last_heartbeat: Record<string, unknown> | null
  last_message: string | null
  last_message_at: string | null
  online: boolean
  label_count: number
  created_at: string
  updated_at: string
}

export interface PushJob {
  id: string
  label_id: string | null
  tag_id: string
  station_code: string | null
  reason: string
  status: JobStatus
  token: number | null
  attempts: number
  image_bytes: number | null
  error: string | null
  result: unknown
  created_at: string
  sent_at: string | null
  completed_at: string | null
}

export interface MqttStatus {
  worker_running: boolean
  connected: boolean
  broker: string | null
  topic_prefix: string | null
  last_error: string | null
  heartbeat_at: string | null
  stats: Record<string, number>
}

export interface BindResult {
  label: Label
  created: boolean
  displaced_tag_id: string | null
  message: string
}

export interface ReplaceResult {
  label: Label
  removed_tag_id: string
  message: string
}

export interface BulkResult {
  created: string[]
  skipped: string[]
  invalid: string[]
}

export interface ImportResult {
  created: number
  updated: number
  unchanged: number
  labels_queued: number
  scheduled: number
  errors: string[]
}

export interface LabelImportResult {
  created: number
  updated: number
  assigned: number
  unchanged: number
  labels_queued: number
  errors: string[]
}

export type ScheduleStatus = 'pending' | 'applied' | 'cancelled' | 'failed'

export interface ScheduledChange {
  id: string
  product_id: string
  product: { id: string; sku: string; name: string; price: string; currency: string } | null
  changes: Record<string, unknown>
  previous: Record<string, unknown>
  run_at: string
  status: ScheduleStatus
  error: string | null
  applied_at: string | null
  labels_queued: number
  created_by: { id: string; full_name: string } | null
  created_at: string
}

export interface SlotCell {
  level: number
  slot: number
  label: Label | null
}

export interface RackSlots {
  rack_id: string
  levels: number
  slots_per_level: number
  cells: SlotCell[]
  unplaced: Label[]
}

export interface DashboardStats {
  total_areas: number
  total_racks: number
  total_templates: number
  total_users: number
  total_slots: number
  active_racks: number
  racks_by_status: CountItem[]
  templates_by_size: CountItem[]
  racks_by_area: CountItem[]
  recent_activity: Activity[]
  total_products: number
  total_labels: number
  bound_labels: number
  labels_by_status: CountItem[]
  total_stations: number
  online_stations: number
  pending_updates: number
  failed_updates_24h: number
}

export interface ListParams {
  page?: number
  page_size?: number
  search?: string
  [key: string]: string | number | boolean | undefined
}
