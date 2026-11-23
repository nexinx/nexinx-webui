import { useEffect, useLayoutEffect } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'

const PREFIX = 'nexinx.scroll:'
const RESTORE_TIMEOUT_MS = 4000

// We restore ourselves: the browser's own restoration runs before the list data has loaded,
// when the page is still short, so it ends up at the top.
if (typeof history !== 'undefined' && 'scrollRestoration' in history) history.scrollRestoration = 'manual'

function read(key: string): number {
  try {
    return Number(sessionStorage.getItem(PREFIX + key)) || 0
  } catch {
    return 0
  }
}

function write(key: string, y: number) {
  try {
    sessionStorage.setItem(PREFIX + key, String(Math.round(y)))
  } catch {
    /* storage blocked: nothing to remember */
  }
}

/**
 * Keeps the scroll position per page (path + query) for this browser tab.
 * - Browser reload and Back/Forward: returns to where you were, waiting for the content to load.
 * - Following a link: starts at the top of the new page.
 * - Filter / page changes inside a list (URL "replace"): the position is left alone.
 */
export function ScrollRestorer() {
  const { pathname, search } = useLocation()
  const navType = useNavigationType()
  const key = pathname + search

  // Remember the position while the user scrolls and when the page is left or reloaded.
  useEffect(() => {
    let frame = 0
    const save = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => write(key, window.scrollY))
    }
    const saveNow = () => write(key, window.scrollY)
    window.addEventListener('scroll', save, { passive: true })
    window.addEventListener('pagehide', saveNow)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', save)
      window.removeEventListener('pagehide', saveNow)
    }
  }, [key])

  // Restore (reload / back / forward) or reset (new page).
  useLayoutEffect(() => {
    if (navType === 'PUSH') {
      window.scrollTo(0, 0)
      return
    }
    if (navType !== 'POP') return
    const target = read(key)
    if (!target) return

    let done = false
    const finish = () => {
      if (done) return
      done = true
      observer.disconnect()
      clearTimeout(timer)
      for (const ev of USER_EVENTS) window.removeEventListener(ev, finish)
    }
    const attempt = () => {
      if (done) return
      const max = document.documentElement.scrollHeight - window.innerHeight
      window.scrollTo(0, Math.min(target, Math.max(0, max)))
      if (max >= target) finish() // content is tall enough: we are there
    }

    // Content arrives in steps (lazy page, then list data); retry whenever the page grows.
    const observer = new ResizeObserver(attempt)
    observer.observe(document.body)
    const timer = setTimeout(finish, RESTORE_TIMEOUT_MS)
    // Never fight the user: stop as soon as they scroll themselves.
    for (const ev of USER_EVENTS) window.addEventListener(ev, finish, { passive: true })
    attempt()
    return finish
  }, [key, navType])

  return null
}

const USER_EVENTS = ['wheel', 'touchstart', 'keydown', 'mousedown'] as const
