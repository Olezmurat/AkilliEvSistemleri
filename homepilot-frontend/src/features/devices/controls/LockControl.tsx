import { Lock, LockOpen } from 'lucide-react'
import type { LockState } from '../../../api/types'
import { quietButton, type Send } from './shared'

export function LockControl({ state, send }: { state: LockState; send: Send }) {
  return (
    <div className="flex items-center justify-between">
      <span
        className={`flex items-center gap-2 text-sm ${state.locked ? 'text-neutral-500' : 'text-red-700'}`}
      >
        {state.locked ? (
          <Lock size={16} strokeWidth={1.5} aria-hidden />
        ) : (
          <LockOpen size={16} strokeWidth={1.5} aria-hidden />
        )}
        {state.locked ? 'Kilitli' : 'Kilit açık'}
      </span>
      <button type="button" onClick={() => send(state.locked ? 'UNLOCK' : 'LOCK')} className={quietButton}>
        {state.locked ? 'Kilidi aç' : 'Kilitle'}
      </button>
    </div>
  )
}
