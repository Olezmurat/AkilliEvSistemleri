import { useState, type CSSProperties } from 'react'
import type { CommandAction } from '../../../api/types'

export type Send = (action: CommandAction, value?: boolean | number | string) => void

export function Switch({
  checked,
  label,
  onChange,
}: {
  checked: boolean
  label: string
  onChange: (v: boolean) => void
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-6 w-10 shrink-0 rounded-full transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 ${
        checked ? 'bg-lamp' : 'bg-neutral-200'
      }`}
    >
      <span
        className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow-[0_1px_2px_rgba(0,0,0,0.15)] dark:bg-neutral-700 transition-transform duration-150 ease-out ${
          checked ? 'translate-x-4' : ''
        }`}
      />
    </button>
  )
}

/**
 * Sürüklerken yalnızca yerel değeri günceller; kullanıcı bıraktığında (fare/dokunma/klavye) tek komut gönderir.
 * Sunucudan yeni değer gelince yerel değer ona eşitlenir.
 */
export function CommitSlider({
  value,
  label,
  onCommit,
  min = 0,
  max = 100,
  active = true,
}: {
  value: number
  label: string
  onCommit: (v: number) => void
  min?: number
  max?: number
  /** Cihaz açıkken sürgü lamba rengini alır; kapalıyken sessiz gri kalır. */
  active?: boolean
}) {
  const [local, setLocal] = useState(value)
  const [synced, setSynced] = useState(value)
  if (value !== synced) {
    // Sunucudan yeni değer geldi: yerel değeri render sırasında eşitle (effect gerekmez)
    setSynced(value)
    setLocal(value)
  }
  const commit = () => {
    if (local !== value) onCommit(local)
  }
  return (
    <label className="flex items-center gap-3 text-neutral-500">
      <span className="sr-only">{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        value={local}
        aria-label={label}
        onChange={(e) => setLocal(Number(e.target.value))}
        onPointerUp={commit}
        onKeyUp={commit}
        onBlur={commit}
        className="range w-full"
        style={
          {
            '--pct': `${((local - min) / (max - min)) * 100}%`,
            '--fill': active ? 'var(--color-lamp)' : 'var(--color-neutral-400)',
          } as CSSProperties
        }
      />
      <span className="w-10 text-right font-mono text-xs tabular-nums">%{local}</span>
    </label>
  )
}

/** Küçük ikincil düğme: kartların içindeki hızlı işlemler. */
export const quietButton =
  'rounded-lg border border-neutral-900/10 bg-white px-3 py-1.5 text-sm font-medium text-neutral-700 transition-colors duration-150 ease-out hover:bg-neutral-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 disabled:opacity-40 disabled:hover:bg-white'
