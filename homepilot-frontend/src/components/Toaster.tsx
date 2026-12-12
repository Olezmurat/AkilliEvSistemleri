import { X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { AnimatedListItem } from '@/components/ui/animated-list'
import { ToastContext, type ToastInput } from './toast'

interface Toast extends Required<ToastInput> {
  id: number
}

const DISMISS_MS = 6000
const MAX_VISIBLE = 4

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const nextId = useRef(1)
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>())

  const dismiss = useCallback((id: number) => {
    clearTimeout(timers.current.get(id))
    timers.current.delete(id)
    setToasts((all) => all.filter((t) => t.id !== id))
  }, [])

  const push = useCallback(
    ({ message, level = 'INFO' }: ToastInput) => {
      const id = nextId.current++
      setToasts((all) => [...all, { id, message, level }].slice(-MAX_VISIBLE))
      timers.current.set(
        id,
        setTimeout(() => dismiss(id), DISMISS_MS),
      )
    },
    [dismiss],
  )

  useEffect(() => {
    const pending = timers.current
    return () => pending.forEach(clearTimeout)
  }, [])

  return (
    <ToastContext.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed right-4 bottom-4 z-50 flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-2">
        {/* Magic UI Animated List: yeni bildirim yaylanarak büyür */}
        {toasts.map((t) => (
          <AnimatedListItem key={t.id}>
            <div
              role={t.level === 'WARNING' ? 'alert' : 'status'}
              className={`pointer-events-auto flex items-start gap-3 rounded-xl border px-4 py-3 text-sm shadow-[0_8px_24px_rgba(0,0,0,0.08)] ${
                t.level === 'WARNING'
                  ? 'border-red-200 bg-red-50 text-red-800'
                  : 'border-neutral-900/8 bg-white text-neutral-900'
              }`}
            >
              <span className="flex-1">{t.message}</span>
              <button
                type="button"
                aria-label="Bildirimi kapat"
                onClick={() => dismiss(t.id)}
                className="rounded p-0.5 text-neutral-500 hover:bg-neutral-900/6 hover:text-neutral-800"
              >
                <X size={14} strokeWidth={1.5} aria-hidden />
              </button>
            </div>
          </AnimatedListItem>
        ))}
      </div>
    </ToastContext.Provider>
  )
}
