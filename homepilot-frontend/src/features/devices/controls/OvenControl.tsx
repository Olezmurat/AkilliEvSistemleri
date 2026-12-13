import { Minus, Plus } from 'lucide-react'
import type { OvenState } from '../../../api/types'
import { OVEN_MAX, OVEN_MIN, OVEN_STEP } from '../appliances'
import { Meter } from './Meter'
import { quietButton, Switch, type Send } from './shared'

export function OvenControl({ name, state, send }: { name: string; state: OvenState; send: Send }) {
  const button = `${quietButton} p-2!`
  const heat = state.targetTemp > 0 ? (state.currentTemp / state.targetTemp) * 100 : 0
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-sm tabular-nums text-neutral-500">{`Şu an ${Math.round(state.currentTemp)} °C`}</span>
        <Switch checked={state.on} label={`${name} aç/kapa`} onChange={(v) => send('SET_POWER', v)} />
      </div>
      {state.on && <Meter label="Isınma" value={heat} />}
      <div className="flex items-center justify-between">
        <button
          type="button"
          aria-label="Fırın sıcaklığını azalt"
          disabled={state.targetTemp <= OVEN_MIN}
          onClick={() => send('SET_TARGET_TEMP', Math.max(OVEN_MIN, state.targetTemp - OVEN_STEP))}
          className={button}
        >
          <Minus size={16} strokeWidth={1.5} aria-hidden />
        </button>
        <span className="text-2xl font-medium tabular-nums text-neutral-900" aria-live="polite">
          {state.targetTemp} °C
        </span>
        <button
          type="button"
          aria-label="Fırın sıcaklığını artır"
          disabled={state.targetTemp >= OVEN_MAX}
          onClick={() => send('SET_TARGET_TEMP', Math.min(OVEN_MAX, state.targetTemp + OVEN_STEP))}
          className={button}
        >
          <Plus size={16} strokeWidth={1.5} aria-hidden />
        </button>
      </div>
    </div>
  )
}
