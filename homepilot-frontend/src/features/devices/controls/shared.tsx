import { useState } from 'react'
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
      className={`relative h-7 w-12 shrink-0 rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
        checked ? 'bg-blue-600' : 'bg-slate-300'
      }`}
    >
      <span
        className={`absolute top-0.5 left-0.5 h-6 w-6 rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-5' : ''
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
  suffix = '%',
}: {
  value: number
  label: string
  onCommit: (v: number) => void
  min?: number
  max?: number
  suffix?: string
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
    <label className="flex items-center gap-3 text-sm text-slate-600">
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
        className="w-full accent-blue-600"
      />
      <span className="w-12 text-right tabular-nums">
        {local}
        {suffix}
      </span>
    </label>
  )
}
