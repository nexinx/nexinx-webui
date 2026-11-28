/**
 * Lightweight i18n. English text is the key, so English needs no dictionary and costs nothing:
 *   t('Save changes')                     -> "Änderungen speichern" in German
 *   t('{n} label(s) queued', { n: 3 })    -> placeholders in {braces}
 * Other languages are separate chunks, downloaded only when selected (see LOADERS).
 * The choice is kept in localStorage. Switching re-mounts the app below <I18nProvider>,
 * so plain `t()` calls anywhere (components, toasts, helpers) pick up the new language.
 */
import { createContext, Fragment, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'

export type Lang = 'en' | 'de' | 'tr' | 'ru' | 'uz'

export const LANGUAGES: { code: Lang; label: string; short: string }[] = [
  { code: 'en', label: 'English', short: 'EN' },
  { code: 'de', label: 'Deutsch', short: 'DE' },
  { code: 'tr', label: 'Türkçe', short: 'TR' },
  { code: 'ru', label: 'Русский', short: 'RU' },
  { code: 'uz', label: 'Oʻzbekcha', short: 'UZ' },
]

export interface Dictionary {
  /** English text -> translation. Use {name} placeholders; {n} also matches any number in the text. */
  messages: Record<string, string>
  /** Messages with free text inside (mostly from the API), e.g. [/^Label (\w+) is already registered$/, 'Etikett $1 …'] */
  patterns?: [RegExp, string][]
}

const EMPTY: Dictionary = { messages: {} }

const LOADERS: Record<Lang, () => Promise<Dictionary>> = {
  en: async () => EMPTY,
  de: async () => (await import('./de')).default,
  tr: async () => (await import('./tr')).default,
  ru: async () => (await import('./ru')).default,
  uz: async () => (await import('./uz')).default,
}

const LOCALES: Record<Lang, string | undefined> = {
  en: undefined, // browser default formatting for dates / numbers
  de: 'de-DE',
  tr: 'tr-TR',
  ru: 'ru-RU',
  uz: 'uz-Latn-UZ',
}

const STORAGE_KEY = 'nexinx.lang'

let current: Lang = 'en'
let dict: Dictionary = EMPTY

function fill(text: string, vars: Record<string, string | number | null | undefined>): string {
  return text.replace(/\{(\w+)\}/g, (m, name: string) => (name in vars ? String(vars[name] ?? '') : m))
}

/** Translate `key` (English text). Unknown keys fall back to the English text. */
export function t(key: string, vars?: Record<string, string | number | null | undefined>): string {
  if (current === 'en' || !key) return vars ? fill(key, vars) : key
  const exact = dict.messages[key]
  if (exact !== undefined) return vars ? fill(exact, vars) : exact
  // "Max 40 characters" -> "Max {n} characters"
  const nums: string[] = []
  const generic = key.replace(/\d+(?:[.,]\d+)?/g, (d) => {
    nums.push(d)
    return '{n}'
  })
  if (nums.length === 1 && dict.messages[generic] !== undefined) return fill(dict.messages[generic], { n: nums[0]! })
  for (const [re, replacement] of dict.patterns ?? []) {
    if (re.test(key)) return key.replace(re, replacement)
  }
  return vars ? fill(key, vars) : key
}

/** Marks a string as translatable where it is defined (e.g. in constants); translate it with t() when shown. */
export const tk = <T extends string>(key: T): T => key

export const getLang = () => current
/** Locale for Intl formatters (undefined = browser default). */
export const getLocale = () => LOCALES[current]

export function savedLang(): Lang {
  try {
    const v = localStorage.getItem(STORAGE_KEY)
    if (v && v in LOADERS) return v as Lang
  } catch {
    /* storage blocked: use the default */
  }
  return 'en'
}

/** Load a language's dictionary and make it current (call before the first render to avoid a flash). */
export async function loadLanguage(lang: Lang): Promise<void> {
  try {
    dict = await LOADERS[lang]()
    current = lang
  } catch {
    dict = EMPTY
    current = 'en'
  }
  document.documentElement.lang = current
}

interface I18nContextValue {
  lang: Lang
  setLang: (lang: Lang) => Promise<void>
}

const I18nContext = createContext<I18nContextValue | null>(null)

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(current)

  const setLang = useCallback(async (next: Lang) => {
    await loadLanguage(next)
    try {
      localStorage.setItem(STORAGE_KEY, next)
    } catch {
      /* ignore */
    }
    setLangState(next)
  }, [])

  const value = useMemo(() => ({ lang, setLang }), [lang, setLang])
  return (
    <I18nContext.Provider value={value}>
      <Fragment key={lang}>{children}</Fragment>
    </I18nContext.Provider>
  )
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext)
  if (!ctx) throw new Error('useI18n must be used inside <I18nProvider>')
  return ctx
}
