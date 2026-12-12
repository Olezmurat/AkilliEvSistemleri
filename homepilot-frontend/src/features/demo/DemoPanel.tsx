import { useEffect, useState } from 'react'
import { BorderBeam } from '@/components/ui/border-beam'
import { useToast } from '../../components/toast'
import { useDemo } from './useDemo'

function isTyping(target: EventTarget | null) {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
  )
}

/** Sunum paneli: geniş ekranda sol altta, telefonda üstte (bildirimler sağ altta çıkar, panelle çakışmaz); adım, ipucu, konuşma notu ve "Sonraki adım". Kumanda tuşları (→, PageDown) da ilerletir. */
export function DemoPanel() {
  const { available, state, next, stop } = useDemo()
  const toast = useToast()
  const [busy, setBusy] = useState(false)

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true)
    try {
      await action()
    } catch (e) {
      toast({ message: e instanceof Error ? e.message : 'Sunum adımı uygulanamadı', level: 'WARNING' })
    } finally {
      setBusy(false)
    }
  }

  const canAdvance =
    available && !!state?.active && !state.running && !busy && state.step < state.steps.length

  useEffect(() => {
    if (!canAdvance) return
    const onKey = (e: KeyboardEvent) => {
      if ((e.key === 'ArrowRight' || e.key === 'PageDown') && !isTyping(e.target)) {
        e.preventDefault()
        void run(next)
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  })

  if (!available || !state?.active) return null

  const total = state.steps.length
  const current = state.step > 0 ? state.steps[state.step - 1] : undefined
  const upcoming = state.steps[state.step]

  return (
    <section
      aria-label="Sunum"
      className="fixed inset-x-4 top-4 z-40 overflow-hidden rounded-xl sm:inset-x-auto sm:top-auto sm:bottom-4 sm:left-4 sm:w-80 border border-neutral-900/10 bg-white p-4 text-sm shadow-[0_8px_24px_rgba(0,0,0,0.12)]"
    >
      {/* Magic UI Border Beam: adım çalışırken panelin kenarında amber bir ışık dolaşır */}
      {state.running && (
        <BorderBeam size={70} duration={3} colorFrom="#f59e0b" colorTo="#fde68a" borderWidth={1.5} />
      )}
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-xs text-neutral-500 tabular-nums">
          {state.step === 0 ? 'Hazır' : `${state.step}/${total}`}
        </span>
        {upcoming && <span className="text-xs text-neutral-500">Sıradaki: {upcoming.title}</span>}
      </div>

      {current ? (
        <>
          <h2 className="mt-2 text-base font-medium text-neutral-900">{current.title}</h2>
          <p className="mt-1 text-neutral-700">{current.hint}</p>
          <details className="mt-2 text-neutral-500">
            <summary className="cursor-pointer select-none hover:text-neutral-900">Ne söyleyin</summary>
            <p className="mt-1">{current.say}</p>
          </details>
        </>
      ) : (
        <p className="mt-2 text-neutral-700">Ev 17:55'te, kış. Hazır olunca ilk adıma geçin</p>
      )}

      <div className="mt-3 flex items-center gap-2">
        <button
          type="button"
          disabled={!canAdvance}
          onClick={() => run(next)}
          className="rounded-lg bg-neutral-900 px-3 py-1.5 font-medium text-white transition-colors duration-150 ease-out hover:bg-neutral-800 disabled:opacity-50"
        >
          {state.running ? 'Sürüyor' : 'Sonraki adım'}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => run(stop)}
          className="rounded-lg px-3 py-1.5 text-neutral-500 transition-colors duration-150 ease-out hover:bg-neutral-900/6 hover:text-neutral-900 disabled:opacity-50"
        >
          Bitir
        </button>
      </div>
    </section>
  )
}
