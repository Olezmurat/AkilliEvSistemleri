import { useLayoutEffect, useRef } from 'react'

/** Son seçili sekmenin yeri: başlık her sayfada yeniden kurulur, zemin buradan kayarak gelir. */
let last: { left: number; width: number } | null = null

/**
 * Üst menüde seçili sayfanın zemini. Sayfa değişince önceki sekmenin yerinden yenisine kayar ve
 * genişliği uyar (imza eğrisi, 300 ms). Hareket azaltma açıksa yerinde belirir.
 */
export function NavPill() {
  const ref = useRef<HTMLSpanElement>(null)

  useLayoutEffect(() => {
    const pill = ref.current
    const link = pill?.parentElement
    if (!pill || !link) return
    const now = { left: link.offsetLeft, width: link.offsetWidth }
    const from = last
    last = now
    const reduce =
      typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!from || reduce || typeof pill.animate !== 'function') return
    if (from.left === now.left && from.width === now.width) return
    pill.animate(
      [
        { transform: `translateX(${from.left - now.left}px)`, width: `${from.width}px` },
        { transform: 'translateX(0)', width: `${now.width}px` },
      ],
      { duration: 300, easing: 'cubic-bezier(0.2, 0, 0, 1)' },
    )
  }, [])

  return (
    <span
      ref={ref}
      aria-hidden
      className="absolute inset-y-0 left-0 w-full rounded-lg bg-neutral-900/7 shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--color-neutral-900)_6%,transparent)]"
    />
  )
}
