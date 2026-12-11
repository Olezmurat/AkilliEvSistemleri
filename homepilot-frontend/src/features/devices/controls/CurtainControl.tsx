import type { CurtainState } from '../../../api/types'
import { CommitSlider, type Send } from './shared'

export function CurtainControl({ state, send }: { state: CurtainState; send: Send }) {
  const quick = 'flex-1 rounded-lg border border-slate-300 py-1.5 text-sm text-slate-700 hover:bg-slate-100'
  return (
    <div className="space-y-3">
      <CommitSlider value={state.position} label="Perde konumu" onCommit={(v) => send('SET_POSITION', v)} />
      <div className="flex gap-2">
        <button type="button" className={quick} onClick={() => send('SET_POSITION', 100)}>
          Aç
        </button>
        <button type="button" className={quick} onClick={() => send('SET_POSITION', 0)}>
          Kapat
        </button>
      </div>
    </div>
  )
}
