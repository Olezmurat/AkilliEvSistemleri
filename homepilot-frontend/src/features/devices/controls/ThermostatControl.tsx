import { Minus, Plus } from 'lucide-react'
import type { ThermostatMode, ThermostatState } from '../../../api/types'
import { Segmented } from '../../../components/Segmented'
import { quietButton, type Send } from './shared'
import { hvacStatus } from '../hvac'
import { ThermostatDial } from './ThermostatDial'

const MIN = 16
const MAX = 30
const STEP = 0.5

const MODES: { value: ThermostatMode; label: string }[] = [
  { value: 'OFF', label: 'Kapalı' },
  { value: 'HEAT', label: 'Isıtma' },
  { value: 'COOL', label: 'Soğutma' },
  { value: 'AUTO', label: 'Otomatik' },
]

export function ThermostatControl({
  state,
  roomTemp,
  send,
}: {
  state: ThermostatState
  roomTemp?: number
  send: Send
}) {
  const status = roomTemp === undefined ? null : hvacStatus(roomTemp, state.mode, state.targetTemp)
  const button = `${quietButton} p-2!`
  return (
    <div className="space-y-3">
      {status && (
        <div className="flex justify-end text-sm text-neutral-500">
          <span className={status === 'Beklemede' ? '' : 'text-neutral-900'}>{status}</span>
        </div>
      )}
      <Segmented
        label="Mod"
        options={MODES}
        value={state.mode}
        onChange={(mode) => send('SET_MODE', mode)}
        layout="grid grid-cols-4"
        size="text-xs"
        item="px-1 py-1.5 font-medium"
      />
      <div className="flex items-center justify-between">
        <button
          type="button"
          aria-label="Sıcaklığı azalt"
          disabled={state.targetTemp <= MIN}
          onClick={() => send('SET_TARGET_TEMP', state.targetTemp - STEP)}
          className={button}
        >
          <Minus size={16} strokeWidth={1.5} aria-hidden />
        </button>
        <ThermostatDial
          value={state.targetTemp}
          min={MIN}
          max={MAX}
          step={STEP}
          mode={state.mode}
          roomTemp={roomTemp}
          onChange={(t) => send('SET_TARGET_TEMP', t)}
        />
        <button
          type="button"
          aria-label="Sıcaklığı artır"
          disabled={state.targetTemp >= MAX}
          onClick={() => send('SET_TARGET_TEMP', state.targetTemp + STEP)}
          className={button}
        >
          <Plus size={16} strokeWidth={1.5} aria-hidden />
        </button>
      </div>
    </div>
  )
}
