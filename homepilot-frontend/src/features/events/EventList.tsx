import { quietButton } from '../devices/controls/shared'
import { useRooms } from '../devices/useRooms'
import { formatDayTime } from '../history/format'
import { describeEvent } from './describeEvent'
import { useEvents } from './useEvents'

function Muted({ children }: { children: string }) {
  return <p className="py-8 text-center text-sm text-neutral-500">{children}</p>
}

export function DeviceFilter({ value, onChange }: { value?: number; onChange: (id?: number) => void }) {
  const { data: rooms } = useRooms()
  return (
    <label className="flex items-center gap-2 text-sm text-neutral-500">
      Cihaz
      <select
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value === '' ? undefined : Number(e.target.value))}
        className="h-9 rounded-lg border border-neutral-900/15 bg-white px-2 text-neutral-900 focus:border-neutral-500 focus:ring-2 focus:ring-neutral-900/10 focus:outline-none"
      >
        <option value="">Tüm cihazlar</option>
        {rooms?.map((room) => (
          <optgroup key={room.id} label={room.name}>
            {room.devices.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
    </label>
  )
}

export function EventList({ deviceId }: { deviceId?: number }) {
  const events = useEvents(deviceId)

  if (events.isPending) return <Muted>Yükleniyor…</Muted>
  if (events.isError) return <Muted>Olaylar yüklenemedi</Muted>
  const items = events.data.pages.flatMap((p) => p.items)
  if (items.length === 0) return <Muted>Henüz olay yok</Muted>

  return (
    <div className="space-y-4">
      <ul aria-label="Olay geçmişi" className="divide-y divide-neutral-900/8">
        {items.map((e) => {
          const { what, who, denied } = describeEvent(e)
          return (
            <li
              key={e.id}
              className="grid grid-cols-[7rem_1fr] gap-x-4 gap-y-1 py-3 text-sm sm:grid-cols-[7rem_14rem_1fr_auto]"
            >
              <span className="font-mono text-xs leading-5 text-neutral-500 tabular-nums">
                {formatDayTime(e.createdAt)}
              </span>
              <span className="min-w-0 truncate text-neutral-500">
                {e.deviceName} · {e.roomName}
              </span>
              <span className={`max-sm:col-start-2 ${denied ? 'text-red-700' : 'text-neutral-900'}`}>
                {what}
              </span>
              <span className="text-neutral-600 max-sm:col-start-2 sm:text-right">{who}</span>
            </li>
          )
        })}
      </ul>
      {events.hasNextPage && (
        <button
          type="button"
          className={quietButton}
          disabled={events.isFetchingNextPage}
          onClick={() => void events.fetchNextPage()}
        >
          Daha fazla
        </button>
      )}
    </div>
  )
}
