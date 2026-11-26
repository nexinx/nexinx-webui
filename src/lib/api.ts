import axios, { AxiosError, type AxiosRequestConfig, type InternalAxiosRequestConfig } from 'axios'

import { t } from '@/i18n'

import type { TokenResponse } from './types'

export const API_BASE_URL = import.meta.env.VITE_API_URL ?? '/api/v1'

/**
 * Access tokens live only in memory (never localStorage) to limit XSS exposure.
 * The refresh token is an httpOnly cookie scoped to /api/v1/auth, so a page reload
 * silently restores the session through POST /auth/refresh.
 */
let accessToken: string | null = null
let onSessionExpired: (() => void) | null = null
let onTokenRefreshed: ((data: TokenResponse) => void) | null = null

export function setAccessToken(token: string | null) {
  accessToken = token
}

export function registerSessionHandlers(handlers: {
  onExpired: () => void
  onRefreshed: (data: TokenResponse) => void
}) {
  onSessionExpired = handlers.onExpired
  onTokenRefreshed = handlers.onRefreshed
}

export const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  timeout: 20_000,
  headers: { 'Content-Type': 'application/json' },
})

api.interceptors.request.use((config) => {
  if (accessToken) config.headers.set('Authorization', `Bearer ${accessToken}`)
  return config
})

// Single-flight refresh: concurrent 401s share one refresh request.
let refreshPromise: Promise<TokenResponse> | null = null

export function refreshSession(): Promise<TokenResponse> {
  if (!refreshPromise) {
    refreshPromise = axios
      .post<TokenResponse | { authenticated: false; detail: string }>(`${API_BASE_URL}/auth/refresh`, null, {
        withCredentials: true,
        timeout: 15_000,
      })
      .then((res) => {
        // No session comes back as 200 {authenticated: false} (no console error); treat it as a failed refresh.
        if (!('access_token' in res.data)) throw new Error(res.data.detail)
        setAccessToken(res.data.access_token)
        onTokenRefreshed?.(res.data)
        return res.data
      })
      .finally(() => {
        refreshPromise = null
      })
  }
  return refreshPromise
}

const AUTH_PATHS = ['/auth/login', '/auth/register', '/auth/refresh', '/auth/logout']

api.interceptors.response.use(
  (res) => res,
  async (error: AxiosError) => {
    const original = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined
    const isAuthCall = AUTH_PATHS.some((p) => original?.url?.includes(p))

    if (error.response?.status === 401 && original && !original._retry && !isAuthCall) {
      original._retry = true
      try {
        await refreshSession()
        return api(original as AxiosRequestConfig)
      } catch {
        setAccessToken(null)
        onSessionExpired?.()
      }
    }
    return Promise.reject(error)
  },
)

/** Extract a human readable message from FastAPI error payloads. */
export function getErrorMessage(error: unknown, fallback = t('Something went wrong. Please try again.')): string {
  if (axios.isAxiosError(error)) {
    if (!error.response) return t('Cannot reach the server. Check your connection.')
    const detail = (error.response.data as { detail?: unknown } | undefined)?.detail
    if (typeof detail === 'string') return t(detail)
    if (Array.isArray(detail) && detail.length) {
      const first = detail[0] as { msg?: string; loc?: (string | number)[] }
      const field = first.loc?.filter((p) => p !== 'body').join('.')
      const msg = t((first.msg ?? fallback).replace(/^Value error, /, ''))
      return field ? `${field}: ${msg}` : msg
    }
    if (error.response.status === 429) return t('Too many attempts. Please wait and try again.')
  }
  if (error instanceof Error && error.message) return t(error.message)
  return t(fallback)
}

/** Strip empty filters so they are not sent as `?search=`. */
export function cleanParams<T extends Record<string, unknown>>(params: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '' && v !== 'all'),
  ) as Partial<T>
}
