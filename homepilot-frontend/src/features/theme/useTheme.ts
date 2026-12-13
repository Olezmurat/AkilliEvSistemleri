import { useEffect, useSyncExternalStore } from 'react'

export type Theme = 'light' | 'dark'

const STORAGE_KEY = 'homepilot-theme'
const QUERY = '(prefers-color-scheme: dark)'

/** Tarayıcı çubuğunun rengi: zeminin üst köşesiyle aynı. public/theme-init.js aynı değerleri kullanır. */
export const THEME_COLORS = { light: '#eef1f9', dark: '#0d1122' } as const

const listeners = new Set<() => void>()

function stored(): Theme | null {
  try {
    const v = localStorage.getItem(STORAGE_KEY)
    return v === 'light' || v === 'dark' ? v : null
  } catch {
    return null
  }
}

/**
 * Geçerli tema: kullanıcı düğmeye bir kez bastıysa onun seçimi; hiç basmadıysa ilk açılışta
 * cihazın ayarı. Ayrı bir "Sistem" seçeneği yok.
 */
function current(): Theme {
  const s = stored()
  if (s) return s
  return typeof window.matchMedia === 'function' && window.matchMedia(QUERY).matches ? 'dark' : 'light'
}

function apply(theme: Theme) {
  const root = document.documentElement
  root.classList.toggle('dark', theme === 'dark')
  root.style.colorScheme = theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLORS[theme])
}

function notify() {
  apply(current())
  listeners.forEach((l) => l())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  // Kullanıcı henüz seçim yapmadıysa cihaz ayarı değişince tema da değişir.
  const media = typeof window.matchMedia === 'function' ? window.matchMedia(QUERY) : null
  media?.addEventListener('change', notify)
  return () => {
    listeners.delete(listener)
    media?.removeEventListener('change', notify)
  }
}

/** Açık / koyu tema; seçim bu cihazda saklanır. */
export function useTheme() {
  const resolved = useSyncExternalStore(subscribe, current)

  useEffect(() => apply(resolved), [resolved])

  const setTheme = (next: Theme) => {
    try {
      localStorage.setItem(STORAGE_KEY, next)
    } catch {
      // saklanamasa da bu oturumda uygulanır
    }
    notify()
  }

  return { resolved, setTheme, toggle: () => setTheme(resolved === 'dark' ? 'light' : 'dark') }
}
