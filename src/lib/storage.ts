/** localStorage that never throws (private mode, blocked storage). Per-device conveniences only. */
export function loadPref<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(`epaper:${key}`)
    return raw === null ? fallback : (JSON.parse(raw) as T)
  } catch {
    return fallback
  }
}

export function savePref(key: string, value: unknown) {
  try {
    localStorage.setItem(`epaper:${key}`, JSON.stringify(value))
  } catch {
    /* storage unavailable */
  }
}
