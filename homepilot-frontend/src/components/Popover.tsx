import { useEffect, useId, useRef, useState, type ReactNode } from 'react'

/**
 * Başlıktaki ikon düğmesinden açılan küçük panel. Escape ve dışarı tıklama kapatır; kapanınca odak
 * düğmeye döner.
 */
export function Popover({
  label,
  icon,
  children,
  width = 'w-72',
}: {
  label: string
  icon: ReactNode
  children: ReactNode
  width?: string
}) {
  const [open, setOpen] = useState(false)
  const id = useId()
  const root = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        button.current?.focus()
      }
    }
    const onPointer = (e: PointerEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPointer)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onPointer)
    }
  }, [open])

  return (
    <div ref={root} className="relative">
      <button
        ref={button}
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className={`flex size-10 items-center justify-center rounded-lg text-neutral-500 transition-colors duration-150 ease-out hover:bg-neutral-900/6 hover:text-neutral-900 focus-visible:outline-2 focus-visible:outline-neutral-900 ${
          open ? 'bg-neutral-900/6 text-neutral-900' : ''
        }`}
      >
        {icon}
      </button>
      {open && (
        <div
          id={id}
          role="dialog"
          aria-label={label}
          className={`absolute right-0 top-12 z-20 ${width} max-w-[calc(100vw-2rem)] rounded-xl border border-neutral-900/8 bg-white p-4 text-sm shadow-[0_8px_24px_rgba(0,0,0,0.08)]`}
        >
          {children}
        </div>
      )}
    </div>
  )
}
