import type { CurtainState } from '../../../api/types'
import { CommitSlider, quietButton, type Send } from './shared'

export function CurtainControl({ state, send }: { state: CurtainState; send: Send }) {
  return (
    <div className="space-y-3">
      <CommitSlider
        value={state.position}
        label="Perde konumu"
        active={false}
        onCommit={(v) => send('SET_POSITION', v)}
      />
      <div className="flex gap-2">
        <button type="button" className={`flex-1 ${quietButton}`} onClick={() => send('SET_POSITION', 100)}>
          Aç
        </button>
        <button type="button" className={`flex-1 ${quietButton}`} onClick={() => send('SET_POSITION', 0)}>
          Kapat
        </button>
      </div>
    </div>
  )
}
