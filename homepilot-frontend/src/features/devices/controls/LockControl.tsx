import { Lock, LockOpen } from 'lucide-react'
import type { LockState } from '../../../api/types'
import type { Send } from './shared'

export function LockControl({ state, send }: { state: LockState; send: Send }) {
  return (
    <div className="flex items-center justify-between">
      <span
        className={`flex items-center gap-1.5 text-sm ${state.locked ? 'text-emerald-700' : 'text-amber-700'}`}
      >
        {state.locked ? <Lock size={16} aria-hidden /> : <LockOpen size={16} aria-hidden />}
        {state.locked ? 'Kilitli' : 'Kilit açık'}
      </span>
      <button
        type="button"
        onClick={() => send(state.locked ? 'UNLOCK' : 'LOCK')}
        className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
      >
        {state.locked ? 'Kilidi aç' : 'Kilitle'}
      </button>
    </div>
  )
}
