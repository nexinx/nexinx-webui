import { useQueryClient } from '@tanstack/react-query'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { toast } from 'sonner'

import { api, refreshSession, registerSessionHandlers, setAccessToken } from '@/lib/api'
import type { TokenResponse, User } from '@/lib/types'
import { t } from '@/i18n'

type AuthStatus = 'loading' | 'authenticated' | 'anonymous'

interface AuthContextValue {
  user: User | null
  status: AuthStatus
  login: (email: string, password: string) => Promise<User>
  register: (data: { email: string; full_name: string; password: string }) => Promise<User>
  logout: () => Promise<void>
  setUser: (user: User) => void
  /** Clear local session state without calling the API (e.g. after password change). */
  clearSession: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [user, setUserState] = useState<User | null>(null)
  const [status, setStatus] = useState<AuthStatus>('loading')

  const applyTokens = useCallback((data: TokenResponse) => {
    setAccessToken(data.access_token)
    setUserState(data.user)
    setStatus('authenticated')
  }, [])

  const clearSession = useCallback(() => {
    setAccessToken(null)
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
    let cancelled = false
    refreshSession()
      .then((data) => !cancelled && applyTokens(data))
      .catch(() => !cancelled && setStatus('anonymous'))
    return () => {
      cancelled = true
    }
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
      const { data } = await api.post<TokenResponse>('/auth/register', body)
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
