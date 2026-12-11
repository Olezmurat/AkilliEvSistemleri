import { useEffect, useSyncExternalStore } from 'react'

export type ThemeChoice = 'system' | 'light' | 'dark'

const STORAGE_KEY = 'homepilot-theme'
const QUERY = '(prefers-color-scheme: dark)'

/** Tarayıcı çubuğunun rengi: zemin rengiyle aynı. public/theme-init.js aynı değerleri kullanır. */
export const THEME_COLORS = { light: '#fafafa', dark: '#0f0f10' } as const

const listeners = new Set<() => void>()

function readChoice(): ThemeChoice {
  try {
    const v = localStorage.getItem(STORAGE_KEY)
    return v === 'light' || v === 'dark' ? v : 'system'
  } catch {
    return 'system'
  }
}

function systemDark(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia(QUERY).matches
}

function resolve(choice: ThemeChoice): 'light' | 'dark' {
  return choice === 'dark' || (choice === 'system' && systemDark()) ? 'dark' : 'light'
}

function apply(resolved: 'light' | 'dark') {
  const root = document.documentElement
  root.classList.toggle('dark', resolved === 'dark')
  root.style.colorScheme = resolved
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLORS[resolved])
}

function notify() {
  apply(resolve(readChoice()))
  listeners.forEach((l) => l())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  const media = typeof window.matchMedia === 'function' ? window.matchMedia(QUERY) : null
  media?.addEventListener('change', notify)
  return () => {
    listeners.delete(listener)
    media?.removeEventListener('change', notify)
  }
}

const snapshot = () => `${readChoice()}:${resolve(readChoice())}`

/** Cihazda saklanan tema seçimi; "Sistem" seçiliyken işletim sisteminin ayarını izler. */
export function useTheme() {
  const [choice, resolved] = useSyncExternalStore(subscribe, snapshot).split(':') as [
    ThemeChoice,
    'light' | 'dark',
  ]

  useEffect(() => apply(resolved), [resolved])

  const setChoice = (next: ThemeChoice) => {
    try {
      localStorage.setItem(STORAGE_KEY, next)
    } catch {
      // saklanamasa da bu oturumda uygulanır
    }
    notify()
  }

  return { choice, resolved, setChoice }
}
