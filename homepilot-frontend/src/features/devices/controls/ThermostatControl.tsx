import { Minus, Plus } from 'lucide-react'
import type { ThermostatMode, ThermostatState } from '../../../api/types'
import type { Send } from './shared'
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
  const button =
    'rounded-full border border-slate-300 p-2 text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-transparent'
  return (
    <div className="space-y-3">
      {roomTemp !== undefined && (
        <div className="flex items-center justify-between text-sm">
          <span className="text-slate-600">Oda {formatTemp(roomTemp)} °C</span>
          {status && (
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                status === 'Isıtıyor'
                  ? 'bg-orange-50 text-orange-700'
                  : status === 'Soğutuyor'
                    ? 'bg-sky-50 text-sky-700'
                    : 'bg-slate-100 text-slate-600'
              }`}
            >
              {status}
            </span>
          )}
        </div>
      )}
      <div
        role="group"
        aria-label="Mod"
        className="grid grid-cols-4 gap-1 rounded-lg bg-slate-100 p-1 text-xs"
      >
        {MODES.map((m) => (
          <button
            key={m.value}
            type="button"
            aria-pressed={state.mode === m.value}
            onClick={() => state.mode !== m.value && send('SET_MODE', m.value)}
            className={`rounded-md px-1 py-1.5 font-medium ${
              state.mode === m.value
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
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
          <Minus size={16} aria-hidden />
        </button>
        <span className="text-2xl font-semibold tabular-nums text-slate-900" aria-live="polite">
          {formatTemp(state.targetTemp)} °C
        </span>
        <button
          type="button"
          aria-label="Sıcaklığı artır"
          disabled={state.targetTemp >= MAX}
          onClick={() => send('SET_TARGET_TEMP', state.targetTemp + STEP)}
          className={button}
        >
          <Plus size={16} aria-hidden />
        </button>
      </div>
    </div>
  )
}
