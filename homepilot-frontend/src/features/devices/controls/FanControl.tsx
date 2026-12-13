import type { FanState } from '../../../api/types'
import { Segmented } from '../../../components/Segmented'
import { Switch, type Send } from './shared'

const SPEEDS = (['1', '2', '3'] as const).map((value) => ({ value, label: value }))

export function FanControl({ name, state, send }: { name: string; state: FanState; send: Send }) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-sm text-neutral-500">{state.on ? `Açık · hız ${state.speed}` : 'Kapalı'}</span>
        <Switch checked={state.on} label={`${name} aç/kapa`} onChange={(v) => send('SET_POWER', v)} />
      </div>
      <Segmented
        label="Hız"
        options={SPEEDS}
        value={String(state.speed) as '1' | '2' | '3'}
        onChange={(v) => send('SET_SPEED', Number(v))}
        layout="grid grid-cols-3"
        size="text-xs"
        item="px-1 py-1.5 font-medium"
      />
    </div>
  )
}
