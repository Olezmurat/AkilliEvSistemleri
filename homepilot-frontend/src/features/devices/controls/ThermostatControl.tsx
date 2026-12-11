import { Minus, Plus } from 'lucide-react'
import type { ThermostatMode, ThermostatState } from '../../../api/types'
import { quietButton, type Send } from './shared'
import { hvacStatus } from '../hvac'

const MIN = 16
const MAX = 30
const STEP = 0.5

const MODES: { value: ThermostatMode; label: string }[] = [
  { value: 'OFF', label: 'Kapalı' },
  { value: 'HEAT', label: 'Isıtma' },
  { value: 'COOL', label: 'Soğutma' },
  { value: 'AUTO', label: 'Otomatik' },
]

const formatTemp = (t: number) =>
  t.toLocaleString('tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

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
      {roomTemp !== undefined && (
        <div className="flex items-center justify-between text-sm text-neutral-500">
          <span>Oda {formatTemp(roomTemp)} °C</span>
          {status && <span className={status === 'Beklemede' ? '' : 'text-neutral-900'}>{status}</span>}
        </div>
      )}
      <div
        role="group"
        aria-label="Mod"
        className="grid grid-cols-4 gap-1 rounded-lg bg-neutral-100 p-1 text-xs"
      >
        {MODES.map((m) => (
          <button
            key={m.value}
            type="button"
            aria-pressed={state.mode === m.value}
            onClick={() => state.mode !== m.value && send('SET_MODE', m.value)}
            className={`rounded-md px-1 py-1.5 font-medium transition-colors duration-150 ease-out ${
              state.mode === m.value
                ? 'bg-white text-neutral-900 shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                : 'text-neutral-600 hover:text-neutral-900'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>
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
        <span className="text-2xl font-medium tabular-nums text-neutral-900" aria-live="polite">
          {formatTemp(state.targetTemp)} °C
        </span>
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
