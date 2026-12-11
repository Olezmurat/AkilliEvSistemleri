import type { ReactNode } from 'react'

/**
 * Birbirini dışlayan seçenekler için düğme grubu (aria-pressed). {@code layout} yalnızca dizilişi
 * değiştirir (ör. dar ekranda iki sütun).
 */
export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
  layout = 'flex',
}: {
  label: string
  options: { value: T; label: ReactNode }[]
  value: T | undefined
  onChange: (v: T) => void
  layout?: string
}) {
  return (
    <div role="group" aria-label={label} className={`${layout} gap-1 rounded-lg bg-neutral-100 p-1 text-sm`}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={`rounded-md px-3 py-1 transition-colors duration-150 ease-out ${
            value === o.value
              ? 'bg-white font-medium text-neutral-900 shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
              : 'text-neutral-500 hover:text-neutral-900'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
