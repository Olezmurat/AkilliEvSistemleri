import type { PlugState } from '../../../api/types'
import { Switch, type Send } from './shared'

export function PlugControl({ name, state, send }: { name: string; state: PlugState; send: Send }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-sm text-neutral-500">
        {state.on ? 'Açık' : 'Kapalı'} ·{' '}
        <span className="font-mono text-xs text-neutral-700 tabular-nums">{state.powerW} W</span>
      </span>
      <Switch checked={state.on} label={`${name} aç/kapa`} onChange={(v) => send('SET_POWER', v)} />
    </div>
  )
}
