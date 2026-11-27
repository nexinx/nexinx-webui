import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

/**
 * Light / dark / modern (glass over a colour gradient) / system theme. The classes on <html>
 * are set before React loads by public/theme-init.js (same storage key), so there is no flash.
 */
export type Theme = 'light' | 'dark' | 'modern' | 'system'

const STORAGE_KEY = 'theme'
const darkQuery = () => window.matchMedia('(prefers-color-scheme: dark)')

function readTheme(): Theme {
  try {
    const v = localStorage.getItem(STORAGE_KEY)
    return v === 'light' || v === 'dark' || v === 'modern' ? v : 'system'
  } catch {
    return 'system'
  }
}

function applyTheme(theme: Theme) {
  const modern = theme === 'modern'
  const dark = modern || theme === 'dark' || (theme === 'system' && darkQuery().matches)
  // Switch without every element animating its colours.
  const style = document.createElement('style')
  style.textContent = '*,*::before,*::after{transition:none!important}'
  document.head.appendChild(style)
  document.documentElement.classList.toggle('dark', dark)
  document.documentElement.classList.toggle('modern', modern)
  document.documentElement.style.colorScheme = dark ? 'dark' : 'light'
  void window.getComputedStyle(document.body).opacity // force the restyle before re-enabling transitions
  requestAnimationFrame(() => style.remove())
}

interface ThemeContextValue {
  theme: Theme
  setTheme: (theme: string) => void
}

const ThemeContext = createContext<ThemeContextValue | null>(null)

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(readTheme)

  useEffect(() => {
    applyTheme(theme)
    if (theme !== 'system') return
    const mq = darkQuery()
    const onChange = () => applyTheme('system')
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [theme])

  const setTheme = useCallback((value: string) => {
    const next: Theme = value === 'light' || value === 'dark' || value === 'modern' ? value : 'system'
    try {
      localStorage.setItem(STORAGE_KEY, next)
    } catch {
      /* storage unavailable: the choice lasts for this visit */
    }
    setThemeState(next)
  }, [])

  const value = useMemo(() => ({ theme, setTheme }), [theme, setTheme])
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext)
  if (!ctx) throw new Error('useTheme must be used inside <ThemeProvider>')
  return ctx
}
