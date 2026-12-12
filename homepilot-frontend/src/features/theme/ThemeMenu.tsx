import { flushSync } from 'react-dom'
import { Monitor, Moon, Sun } from 'lucide-react'
import { getThemeTransitionClipPaths } from '@/components/ui/theme-transition'
import { Popover } from '../../components/Popover'
import { Segmented } from '../../components/Segmented'
import { useTheme, type ThemeChoice } from './useTheme'

const OPTIONS: { value: ThemeChoice; label: string }[] = [
  { value: 'system', label: 'Sistem' },
  { value: 'light', label: 'Açık' },
  { value: 'dark', label: 'Koyu' },
]

function resolvedOf(choice: ThemeChoice): 'light' | 'dark' {
  if (choice !== 'system') return choice
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light'
}

/**
 * Tema değişimi, Magic UI Animated Theme Toggler'ın tekniğiyle: yeni tema tıklanan düğmeden açılan bir
 * daire içinde ekrana yayılır (View Transitions). Desteklemeyen tarayıcıda ya da hareket azaltma
 * açıkken doğrudan değişir.
 */
function changeWithReveal(next: ThemeChoice, current: 'light' | 'dark', apply: (c: ThemeChoice) => void) {
  const reduce =
    typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (resolvedOf(next) === current || reduce || typeof document.startViewTransition !== 'function') {
    apply(next)
    return
  }
  const origin =
    document.activeElement instanceof HTMLElement ? document.activeElement.getBoundingClientRect() : null
  const w = window.innerWidth
  const h = window.innerHeight
  const cx = origin ? origin.left + origin.width / 2 : w / 2
  const cy = origin ? origin.top + origin.height / 2 : 0
  const radius = Math.hypot(Math.max(cx, w - cx), Math.max(cy, h - cy))
  const transition = document.startViewTransition(() => flushSync(() => apply(next)))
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

/** Başlıktaki tema seçimi: Sistem / Açık / Koyu; seçim bu cihazda saklanır. */
export function ThemeMenu() {
  const { choice, resolved, setChoice } = useTheme()
  const Icon = choice === 'system' ? Monitor : resolved === 'dark' ? Moon : Sun
  return (
    <Popover label="Tema" icon={<Icon size={18} strokeWidth={1.5} aria-hidden />} width="w-auto">
      <div className="flex flex-col gap-3">
        <h2 className="font-medium text-neutral-900">Tema</h2>
        <Segmented
          label="Tema seçimi"
          options={OPTIONS}
          value={choice}
          onChange={(next) => changeWithReveal(next, resolved, setChoice)}
        />
      </div>
    </Popover>
  )
}
