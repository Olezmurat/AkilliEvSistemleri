import { Header } from '../components/Header'
import { DeviceCard } from '../features/devices/DeviceCard'
import { useRooms } from '../features/devices/useRooms'
import { useLiveStream } from '../features/live/useLiveStream'
import { SceneBar } from '../features/scenes/SceneBar'
import { HouseSummary } from '../features/sensors/HouseSummary'
import { SensorChips } from '../features/sensors/SensorChips'

export function DashboardPage() {
  useLiveStream()
  const { data: rooms, isPending, isError, refetch } = useRooms()

  return (
    <div className="min-h-svh bg-slate-50">
      <Header />
      <main className="mx-auto max-w-6xl space-y-8 px-4 py-6">
        <HouseSummary />
        <SceneBar />
        {isPending && <p className="text-slate-500">Ev yükleniyor…</p>}
        {isError && (
          <div role="alert" className="rounded-xl bg-red-50 p-4 text-red-700">
            Cihazlar yüklenemedi.{' '}
            <button type="button" className="font-medium underline" onClick={() => void refetch()}>
              Tekrar dene
            </button>
          </div>
        )}
        {rooms?.length === 0 && <p className="text-slate-500">Henüz oda tanımlanmamış.</p>}
        {rooms?.map((room) => {
          const roomTemp = room.sensors.find((s) => s.type === 'TEMPERATURE')?.value
          return (
            <section key={room.id} aria-labelledby={`room-${room.id}`} className="space-y-3">
              <div className="flex flex-wrap items-center gap-3">
                <h2 id={`room-${room.id}`} className="text-lg font-semibold text-slate-900">
                  {room.name}
                </h2>
                <SensorChips sensors={room.sensors} />
              </div>
              {room.devices.length === 0 ? (
                <p className="text-sm text-slate-500">Bu odada cihaz yok.</p>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {room.devices.map((device) => (
                    <DeviceCard key={device.id} device={device} roomTemp={roomTemp} />
                  ))}
                </div>
              )}
            </section>
          )
        })}
      </main>
    </div>
  )
}
