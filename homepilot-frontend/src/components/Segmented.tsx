import { useId, type ReactNode } from 'react'
import { motion, useReducedMotion } from 'motion/react'

/** Seçili seçeneğin zemini bir seçenekten ötekine kayar (Corporate hareket dili: imza eğrisi, 250 ms). */
const SLIDE = { type: 'tween', duration: 0.25, ease: [0.2, 0, 0, 1] } as const

/**
 * Birbirini dışlayan seçenekler için düğme grubu (aria-pressed). {@code layout} yalnızca dizilişi
 * değiştirir (ör. dar ekranda iki sütun). Seçim değişince zemin eskisinden yenisine kayar.
 */
export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
  layout = 'flex',
  size = 'text-sm',
  item = 'px-3 py-1',
  disabled = false,
}: {
  label: string
  options: { value: T; label: ReactNode }[]
  value: T | undefined
  onChange: (v: T) => void
  layout?: string
  /** Yazı boyutu (grubun tamamı) */
  size?: string
  /** Seçenek iç boşluğu */
  item?: string
  /** Tüm grup kilitli (ör. çalışan makinede program) */
  disabled?: boolean
}) {
  const group = useId()
  const reduce = useReducedMotion()
  return (
    <div role="group" aria-label={label} className={`${layout} gap-1 rounded-lg bg-neutral-100 p-1 ${size}`}>
      {options.map((o) => {
        const selected = value === o.value
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={selected}
            disabled={disabled}
            onClick={() => !selected && onChange(o.value)}
            className={`relative rounded-md ${item} ${
              selected ? 'font-medium text-neutral-900' : 'text-neutral-500 hover:text-neutral-900'
            } disabled:cursor-not-allowed disabled:opacity-50`}
          >
            {selected && (
              <motion.span
                layoutId={`seg-${group}`}
                transition={reduce ? { duration: 0 } : SLIDE}
                className="absolute inset-0 rounded-md bg-white shadow-[var(--shadow-raise)]"
                aria-hidden
              />
            )}
            <span className="relative">{o.label}</span>
          </button>
        )
      })}
    </div>
  )
}
