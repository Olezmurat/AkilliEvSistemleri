import type { LightState } from '../../../api/types'
import { CommitSlider, Switch, type Send } from './shared'

export function LightControl({ name, state, send }: { name: string; state: LightState; send: Send }) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-sm text-neutral-500">{state.on ? 'Açık' : 'Kapalı'}</span>
        <Switch checked={state.on} label={`${name} aç/kapa`} onChange={(v) => send('SET_POWER', v)} />
      </div>
      <CommitSlider
        value={state.brightness}
        label="Parlaklık"
        active={state.on}
        onCommit={(v) => send('SET_BRIGHTNESS', v)}
      />
    </div>
  )
}
