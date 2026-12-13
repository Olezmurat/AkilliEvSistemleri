import type { VacuumState } from '../../../api/types'
import { useRooms } from '../useRooms'
import { batteryText, isMower, vacuumLabels } from '../appliances'
import { Meter } from './Meter'
import { quietButton, type Send } from './shared'

/** Sunucunun temizliğe başlamak için istediği en düşük pil (CommandValidator.VACUUM_MIN_BATTERY) */
const MIN_BATTERY = 20

export function VacuumControl({ name, state, send }: { name: string; state: VacuumState; send: Send }) {
  const { data: rooms } = useRooms()
  const labels = vacuumLabels(name)
  const room = rooms?.find((r) => r.id === state.roomId)?.name
  const status =
    state.status === 'CLEANING' && room && !isMower(name) ? `${labels.CLEANING}: ${room}` : labels[state.status]
  const docked = state.status === 'DOCKED'
  const low = state.battery < MIN_BATTERY
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-sm text-neutral-500">
        <span aria-live="polite">{status}</span>
        <span className="font-mono text-xs tabular-nums text-neutral-700">
          Pil {batteryText(state.battery)}
        </span>
      </div>
      <Meter label="Pil" value={state.battery} tone={low ? 'warn' : 'lamp'} />
      <div className="flex justify-end">
        {docked ? (
          <button
            type="button"
            disabled={low}
            title={low ? 'Pil yetersiz' : undefined}
            onClick={() => send('START')}
            className={quietButton}
          >
            {isMower(name) ? 'Biç' : 'Temizle'}
          </button>
        ) : (
          <button
            type="button"
            disabled={state.status === 'RETURNING'}
            onClick={() => send('DOCK')}
            className={quietButton}
          >
            İstasyona dön
          </button>
        )}
      </div>
    </div>
  )
}
