import { useQueryClient } from '@tanstack/react-query'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { toast } from 'sonner'

import { api, refreshSession, registerSessionHandlers, setAccessToken } from '@/lib/api'
import type { TokenResponse, User } from '@/lib/types'
import { loadPref, savePref } from '@/lib/storage'
import { t } from '@/i18n'

type AuthStatus = 'loading' | 'authenticated' | 'anonymous'

interface AuthContextValue {
  user: User | null
  status: AuthStatus
  login: (email: string, password: string) => Promise<User>
  /** Returns the signed-in user, or null when the account waits for admin approval. */
  register: (data: { email: string; full_name: string; password: string }) => Promise<User | null>
  logout: () => Promise<void>
  setUser: (user: User) => void
  /** Clear local session state without calling the API (e.g. after password change). */
  clearSession: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [user, setUserState] = useState<User | null>(null)
  // Signed out in this browser: skip restoring the session (the call would only log a 401).
  const [status, setStatus] = useState<AuthStatus>(() =>
    loadPref<boolean | null>('session', null) === false ? 'anonymous' : 'loading',
  )

  const applyTokens = useCallback((data: TokenResponse) => {
    setAccessToken(data.access_token)
    savePref('session', true)
    setUserState(data.user)
    setStatus('authenticated')
  }, [])

  const clearSession = useCallback(() => {
    setAccessToken(null)
    savePref('session', false)
    setUserState(null)
    setStatus('anonymous')
    queryClient.clear()
  }, [queryClient])

  useEffect(() => {
    registerSessionHandlers({
      onRefreshed: applyTokens,
      onExpired: () => {
        clearSession()
        toast.info(t('Your session has expired. Please sign in again.'))
      },
    })
  }, [applyTokens, clearSession])

  // Restore the session from the httpOnly refresh cookie on first load.
  useEffect(() => {
    if (status === 'anonymous') return // known to be signed out: nothing to restore
    let cancelled = false
    refreshSession()
      .then((data) => !cancelled && applyTokens(data))
      .catch(() => !cancelled && setStatus('anonymous'))
    return () => {
      cancelled = true
    }
    // Runs once on load; later status changes must not re-trigger it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [applyTokens])

  const login = useCallback(
    async (email: string, password: string) => {
      const { data } = await api.post<TokenResponse>('/auth/login', { email, password })
      applyTokens(data)
      return data.user
    },
    [applyTokens],
  )

  const register = useCallback(
    async (body: { email: string; full_name: string; password: string }) => {
      const { data } = await api.post<TokenResponse | { pending_approval: true }>('/auth/register', body)
      if ('pending_approval' in data) return null
      applyTokens(data)
      return data.user
    },
    [applyTokens],
  )

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout')
    } catch {
      // ignore network errors: the local session is cleared regardless
    }
    clearSession()
  }, [clearSession])

  const value = useMemo<AuthContextValue>(
    () => ({ user, status, login, register, logout, setUser: setUserState, clearSession }),
    [user, status, login, register, logout, clearSession],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
