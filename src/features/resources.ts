import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { api, cleanParams } from '@/lib/api'
import type {
  Activity,
  Area,
  BindResult,
  BulkResult,
  ColorMode,
  DashboardStats,
  DisplaySize,
  ImportResult,
  Label,
  LabelImportResult,
  ListParams,
  MqttStatus,
  Page,
  Product,
  PushJob,
  Rack,
  RackSlots,
  ReplaceResult,
  ScheduledChange,
  Station,
  Template,
  TemplateElement,
  User,
  UserRole,
} from '@/lib/types'

/**
 * Generic CRUD hooks for a REST collection. `related` lists other query keys whose
 * data is derived from this resource (e.g. rack counts on areas) and must be refreshed.
 */
function createResource<T extends { id: string }, TCreate, TUpdate = Partial<TCreate>>(
  key: string,
  path: string,
  related: string[] = [],
) {
  const invalidateKeys = [key, 'dashboard', ...related]

  const useInvalidate = () => {
    const qc = useQueryClient()
    return () => Promise.all(invalidateKeys.map((k) => qc.invalidateQueries({ queryKey: [k] })))
  }

  return {
    useList(params: ListParams = {}, options: { enabled?: boolean } = {}) {
      return useQuery({
        queryKey: [key, 'list', params],
        queryFn: async () => (await api.get<Page<T>>(path, { params: cleanParams(params) })).data,
        placeholderData: keepPreviousData,
        ...options,
      })
    },
    useOne(id: string | undefined, options: { refetchInterval?: (data: T | undefined) => number | false } = {}) {
      return useQuery({
        queryKey: [key, 'detail', id],
        queryFn: async () => (await api.get<T>(`${path}/${id}`)).data,
        enabled: !!id,
        refetchInterval: options.refetchInterval ? (q) => options.refetchInterval!(q.state.data) : undefined,
      })
    },
    useCreate() {
      const invalidate = useInvalidate()
      return useMutation({
        mutationFn: async (body: TCreate) => (await api.post<T>(path, body)).data,
        onSuccess: invalidate,
      })
    },
    useUpdate() {
      const invalidate = useInvalidate()
      return useMutation({
        mutationFn: async ({ id, data }: { id: string; data: TUpdate }) =>
          (await api.patch<T>(`${path}/${id}`, data)).data,
        onSuccess: invalidate,
      })
    },
    useDelete() {
      const invalidate = useInvalidate()
      return useMutation({
        mutationFn: async (id: string) => {
          await api.delete(`${path}/${id}`)
        },
        onSuccess: invalidate,
      })
    },
  }
}

// ---- Payload types -----------------------------------------------------------

export interface AreaInput {
  name: string
  code: string
  location?: string | null
  description?: string | null
}

export interface RackInput {
  name: string
  code: string
  area_id: string
  default_template_id: string | null
  levels: number
  slots_per_level: number
  status: Rack['status']
  description?: string | null
}

export interface TemplateInput {
  name: string
  description?: string | null
  size: string
  color_mode: Template['color_mode']
  orientation: Template['orientation']
  elements: TemplateElement[]
  is_active: boolean
}

export interface UserCreateInput {
  email: string
  full_name: string
  password: string
  role: UserRole
  is_active: boolean
}

export interface UserUpdateInput {
  full_name?: string
  role?: UserRole
  is_active?: boolean
  password?: string
}

export interface ProductInput {
  sku: string
  name: string
  price: string
  barcode?: string | null
  old_price?: string | null
  currency: string
  unit?: string | null
  unit_price?: string | null
  category?: string | null
  origin?: string | null
  promo?: string | null
  url?: string | null
  description?: string | null
  extra?: Record<string, string>
  images?: string[]
}

export interface LabelInput {
  tag_id: string
  size: string
  color_mode: ColorMode
  station_id?: string | null
  notes?: string | null
}

export interface LabelUpdateInput {
  size?: string
  color_mode?: ColorMode
  station_id?: string | null
  template_id?: string | null
  notes?: string | null
  push?: boolean
}

export interface StationInput {
  code: string
  name: string
  area_id: string | null
  is_enabled: boolean
  notes?: string | null
}

export interface LocationInput {
  rack_id?: string | null
  level?: number | null
  slot?: number | null
}

export interface BindInput extends LocationInput {
  product_id: string
  template_id?: string | null
  set_location?: boolean
  push?: boolean
}

export interface ScanBindInput extends LocationInput {
  /** Scanned barcode or SKU; or use product_id. */
  product_code?: string
  product_id?: string
  tag_id: string
  size?: string | null
  color_mode?: ColorMode
  template_id?: string | null
  station_id?: string | null
}

// ---- Resources ---------------------------------------------------------------

export const areasApi = createResource<Area, AreaInput>('areas', '/areas', ['racks'])
export const racksApi = createResource<Rack, RackInput>('racks', '/racks', ['areas', 'templates'])
export const templatesApi = createResource<Template, TemplateInput>('templates', '/templates', ['racks'])
export const usersApi = createResource<User, UserCreateInput, UserUpdateInput>('users', '/users', ['activity'])
export const productsApi = createResource<
  Product,
  ProductInput,
  Partial<ProductInput> & { push?: boolean; apply_at?: string | null }
>('products', '/products', ['labels', 'jobs', 'schedules'])
export const labelsApi = createResource<Label, LabelInput, LabelUpdateInput>('labels', '/labels', [
  'products',
  'stations',
  'jobs',
  'rack-slots',
])
export const stationsApi = createResource<Station, StationInput, Partial<StationInput>>('stations', '/stations', [
  'labels',
])

// ---- Labels: scanner flows & actions ---------------------------------------------

const LABEL_KEYS = ['labels', 'products', 'jobs', 'dashboard', 'rack-slots', 'stations']

function useInvalidateLabels() {
  const qc = useQueryClient()
  return () => Promise.all(LABEL_KEYS.map((k) => qc.invalidateQueries({ queryKey: [k] })))
}

export function useScanBind() {
  const invalidate = useInvalidateLabels()
  return useMutation({
    mutationFn: async (body: ScanBindInput) => (await api.post<BindResult>('/labels/scan-bind', body)).data,
    onSuccess: invalidate,
  })
}

export function useReplaceLabel() {
  const invalidate = useInvalidateLabels()
  return useMutation({
    mutationFn: async (body: { old_tag_id: string; new_tag_id: string }) =>
      (await api.post<ReplaceResult>('/labels/replace', body)).data,
    onSuccess: invalidate,
  })
}

export function useBindLabel() {
  const invalidate = useInvalidateLabels()
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: BindInput }) =>
      (await api.post<BindResult>(`/labels/${id}/bind`, data)).data,
    onSuccess: invalidate,
  })
}

export function useUnbindLabel() {
  const invalidate = useInvalidateLabels()
  return useMutation({
    mutationFn: async ({ id, clearLocation = false }: { id: string; clearLocation?: boolean }) =>
      (await api.post<Label>(`/labels/${id}/unbind`, null, { params: { clear_location: clearLocation } })).data,
    onSuccess: invalidate,
  })
}

export function usePushLabel() {
  const invalidate = useInvalidateLabels()
  return useMutation({
    mutationFn: async (id: string) => (await api.post<PushJob>(`/labels/${id}/push`)).data,
    onSuccess: invalidate,
  })
}

export function useBulkRegister() {
  const invalidate = useInvalidateLabels()
  return useMutation({
    mutationFn: async (body: { tag_ids: string[]; size: string; color_mode: ColorMode; station_id?: string | null }) =>
      (await api.post<BulkResult>('/labels/bulk', body)).data,
    onSuccess: invalidate,
  })
}

export function useRetryFailed() {
  const invalidate = useInvalidateLabels()
  return useMutation({
    mutationFn: async () => (await api.post<{ queued: number }>('/labels/retry-failed')).data,
    onSuccess: invalidate,
  })
}

export function useRetryJob() {
  const invalidate = useInvalidateLabels()
  return useMutation({
    mutationFn: async (id: string) => (await api.post<{ queued: number }>(`/jobs/${id}/retry`)).data,
    onSuccess: invalidate,
  })
}

function isNotFound(err: unknown) {
  return (err as { response?: { status?: number } }).response?.status === 404
}

/** Look up a label by its tag id; resolves to null when it is not registered. */
export async function lookupLabel(tagId: string): Promise<Label | null> {
  try {
    return (await api.get<Label>('/labels/lookup', { params: { tag_id: tagId } })).data
  } catch (err) {
    if (isNotFound(err)) return null
    throw err
  }
}

/** Look up a product by scanned barcode or SKU; resolves to null when unknown. */
export async function lookupProduct(code: string): Promise<Product | null> {
  try {
    return (await api.get<Product>('/products/lookup', { params: { code } })).data
  } catch (err) {
    if (isNotFound(err)) return null
    throw err
  }
}

export function useLabelJobs(id: string | undefined) {
  return useQuery({
    queryKey: ['jobs', 'label', id],
    queryFn: async () => (await api.get<PushJob[]>(`/labels/${id}/jobs`)).data,
    enabled: !!id,
    refetchInterval: 5_000,
  })
}

export function useJobs(params: ListParams = {}) {
  return useQuery({
    queryKey: ['jobs', 'list', params],
    queryFn: async () => (await api.get<Page<PushJob>>('/jobs', { params: cleanParams(params) })).data,
    placeholderData: keepPreviousData,
    refetchInterval: 5_000,
  })
}

export function useJobsSummary() {
  return useQuery({
    queryKey: ['jobs', 'summary'],
    queryFn: async () => (await api.get<Record<string, number>>('/jobs/summary')).data,
    refetchInterval: 10_000,
  })
}

export function useRackSlots(rackId: string | undefined) {
  return useQuery({
    queryKey: ['rack-slots', rackId],
    queryFn: async () => (await api.get<RackSlots>(`/racks/${rackId}/slots`)).data,
    enabled: !!rackId,
  })
}

export function useMqttStatus() {
  return useQuery({
    queryKey: ['mqtt-status'],
    queryFn: async () => (await api.get<MqttStatus>('/system/mqtt')).data,
    refetchInterval: 10_000,
  })
}

export function useProductCategories() {
  return useQuery({
    queryKey: ['products', 'categories'],
    queryFn: async () => (await api.get<string[]>('/products/categories')).data,
    staleTime: 30_000,
  })
}

export function useImportProducts() {
  const invalidate = useInvalidateLabels()
  return useMutation({
    mutationFn: async ({ file, applyAt }: { file: File; applyAt?: string | null }) => {
      const form = new FormData()
      form.append('file', file)
      if (applyAt) form.append('apply_at', applyAt)
      return (
        await api.post<ImportResult>('/products/import', form, {
          headers: { 'Content-Type': 'multipart/form-data' },
          timeout: 120_000,
        })
      ).data
    },
    onSuccess: invalidate,
  })
}

export interface LabelImportInput {
  file: File
  size?: string | null
  colorMode: ColorMode
  stationId?: string | null
  push: boolean
}

export function useImportLabels() {
  const invalidate = useInvalidateLabels()
  return useMutation({
    mutationFn: async ({ file, size, colorMode, stationId, push }: LabelImportInput) => {
      const form = new FormData()
      form.append('file', file)
      if (size) form.append('size', size)
      form.append('color_mode', colorMode)
      if (stationId) form.append('station_id', stationId)
      form.append('push', String(push))
      return (
        await api.post<LabelImportResult>('/labels/import', form, {
          headers: { 'Content-Type': 'multipart/form-data' },
          timeout: 120_000,
        })
      ).data
    },
    onSuccess: invalidate,
  })
}

// ---- Scheduled product changes ----------------------------------------------------

const SCHEDULE_KEYS = ['schedules', 'products', 'labels', 'jobs', 'dashboard']

function useInvalidateSchedules() {
  const qc = useQueryClient()
  return () => Promise.all(SCHEDULE_KEYS.map((k) => qc.invalidateQueries({ queryKey: [k] })))
}

export function useSchedules(params: ListParams = {}, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: ['schedules', 'list', params],
    queryFn: async () => (await api.get<Page<ScheduledChange>>('/schedules', { params: cleanParams(params) })).data,
    placeholderData: keepPreviousData,
    refetchInterval: 30_000,
    ...options,
  })
}

export function useSchedulesSummary() {
  return useQuery({
    queryKey: ['schedules', 'summary'],
    queryFn: async () => (await api.get<Record<string, number>>('/schedules/summary')).data,
    refetchInterval: 30_000,
  })
}

export function useCancelSchedule() {
  const invalidate = useInvalidateSchedules()
  return useMutation({
    mutationFn: async (id: string) => (await api.post<ScheduledChange>(`/schedules/${id}/cancel`)).data,
    onSuccess: invalidate,
  })
}

export function useApplyScheduleNow() {
  const invalidate = useInvalidateSchedules()
  return useMutation({
    mutationFn: async (id: string) => (await api.post<ScheduledChange>(`/schedules/${id}/apply`)).data,
    onSuccess: invalidate,
  })
}

export function useReschedule() {
  const invalidate = useInvalidateSchedules()
  return useMutation({
    mutationFn: async ({ id, runAt }: { id: string; runAt: string }) =>
      (await api.patch<ScheduledChange>(`/schedules/${id}`, { run_at: runAt })).data,
    onSuccess: invalidate,
  })
}

/** A stored product image as an object URL. Files never change (unique timestamp names), so cache them. */
export function useMediaUrl(path: string | null) {
  return useQuery({
    queryKey: ['media', path],
    queryFn: async () => URL.createObjectURL((await api.get<Blob>(`/media/${path}`, { responseType: 'blob' })).data),
    enabled: !!path,
    staleTime: Infinity,
    gcTime: 10 * 60_000,
    retry: false,
  })
}

/** Upload product images; returns stored paths (attach them to a product with `images`). */
export function useUploadProductImages() {
  return useMutation({
    mutationFn: async (files: File[]) => {
      const form = new FormData()
      for (const f of files) form.append('files', f)
      return (
        await api.post<{ paths: string[]; errors: string[] }>('/media/products', form, {
          headers: { 'Content-Type': 'multipart/form-data' },
          timeout: 120_000,
        })
      ).data
    },
  })
}

export async function downloadFile(path: string, filename: string) {
  const res = await api.get<Blob>(path, { responseType: 'blob' })
  saveBlob(res.data, filename)
}

/** Save a blob as a file. The link must be in the page for Firefox/Safari. */
export function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.style.display = 'none'
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30_000)
}

/** Fetch an authenticated image (e.g. a rendered label) as an object URL. */
export function useImageUrl(path: string | null, version?: string | number) {
  return useQuery({
    queryKey: ['image', path, version],
    queryFn: async () => URL.createObjectURL((await api.get<Blob>(path!, { responseType: 'blob' })).data),
    enabled: !!path,
    staleTime: 0,
    gcTime: 30_000,
    retry: false,
  })
}

export function useStationOptions() {
  return useQuery({
    queryKey: ['stations', 'options'],
    queryFn: async () => (await api.get<Page<Station>>('/stations', { params: { page_size: 100 } })).data.items,
    staleTime: 30_000,
  })
}

export function useRackOptions() {
  return useQuery({
    queryKey: ['racks', 'options'],
    queryFn: async () => (await api.get<Page<Rack>>('/racks', { params: { page_size: 100 } })).data.items,
    staleTime: 30_000,
  })
}

export function useTemplateOptions() {
  return useQuery({
    queryKey: ['templates', 'options-full'],
    queryFn: async () => (await api.get<Page<Template>>('/templates', { params: { page_size: 100 } })).data.items,
    staleTime: 30_000,
  })
}

export function useDuplicateTemplate() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => (await api.post<Template>(`/templates/${id}/duplicate`)).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['templates'] }),
  })
}

/** Make a template the default for its size (or stop it being the default). */
export function useSetDefaultTemplate() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, isDefault }: { id: string; isDefault: boolean }) =>
      (await api.request<Template>({ method: isDefault ? 'POST' : 'DELETE', url: `/templates/${id}/default` })).data,
    onSuccess: () => Promise.all(['templates', 'labels', 'jobs'].map((k) => qc.invalidateQueries({ queryKey: [k] }))),
  })
}

export function useDisplaySizes() {
  return useQuery({
    queryKey: ['templates', 'sizes'],
    queryFn: async () => (await api.get<DisplaySize[]>('/templates/sizes')).data,
    staleTime: Infinity,
  })
}

export function useDashboardStats() {
  return useQuery({
    queryKey: ['dashboard', 'stats'],
    queryFn: async () => (await api.get<DashboardStats>('/dashboard/stats')).data,
    refetchInterval: 60_000,
  })
}

export function useActivity(params: ListParams = {}) {
  return useQuery({
    queryKey: ['activity', params],
    queryFn: async () => (await api.get<Page<Activity>>('/activity', { params: cleanParams(params) })).data,
    placeholderData: keepPreviousData,
  })
}

/** Fetch every option for a select (areas/templates). Capped at 100 – the API max page size. */
export function useOptions(kind: 'areas' | 'templates') {
  return useQuery({
    queryKey: [kind, 'options'],
    queryFn: async () => (await api.get<Page<Area | Template>>(`/${kind}`, { params: { page_size: 100 } })).data.items,
    staleTime: 30_000,
  })
}
