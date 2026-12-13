import { useRef } from 'react'
import { flushSync } from 'react-dom'
import { Moon, Sun } from 'lucide-react'
import { getThemeTransitionClipPaths } from '@/components/ui/theme-transition'
import { useTheme } from './useTheme'

/**
 * Başlıktaki tek tema düğmesi: her tıklama açık ile koyu arasında geçer. Yeni tema, Magic UI Animated
 * Theme Toggler'ın tekniğiyle düğmeden açılan bir daire içinde ekrana yayılır (View Transitions).
 * Desteklemeyen tarayıcıda ya da hareket azaltma açıkken doğrudan değişir.
 */
export function ThemeToggle() {
  const { resolved, toggle } = useTheme()
  const button = useRef<HTMLButtonElement>(null)
  const dark = resolved === 'dark'

  const onClick = () => {
    const reduce =
      typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduce || typeof document.startViewTransition !== 'function') {
      toggle()
      return
    }
    const rect = button.current?.getBoundingClientRect()
    const w = window.innerWidth
    const h = window.innerHeight
    const cx = rect ? rect.left + rect.width / 2 : w / 2
    const cy = rect ? rect.top + rect.height / 2 : 0
    const radius = Math.hypot(Math.max(cx, w - cx), Math.max(cy, h - cy))
    const transition = document.startViewTransition(() => flushSync(toggle))
    void transition.ready.then(() => {
      const [from, to] = getThemeTransitionClipPaths('circle', cx, cy, radius, w, h)
      document.documentElement.animate(
        { clipPath: [from, to] },
        {
          duration: 550,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          pseudoElement: '::view-transition-new(root)',
        },
      )
    })
  }

  const label = dark ? 'Açık temaya geç' : 'Koyu temaya geç'
  return (
    <button
      ref={button}
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="flex h-10 w-10 items-center justify-center rounded-lg text-neutral-500 transition-colors duration-150 ease-out hover:bg-neutral-900/6 hover:text-neutral-900 focus-visible:outline-2 focus-visible:outline-neutral-900"
    >
      {/* koyu temadayken güneş (açığa dön), açıktayken ay */}
      {dark ? (
        <Sun size={18} strokeWidth={1.5} aria-hidden />
      ) : (
        <Moon size={18} strokeWidth={1.5} aria-hidden />
      )}
    </button>
  )
}
