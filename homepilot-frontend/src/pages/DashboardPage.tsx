import { Header } from '../components/Header'
import { DeviceCard } from '../features/devices/DeviceCard'
import { useDeviceStream } from '../features/devices/useDeviceStream'
import { useRooms } from '../features/devices/useRooms'

export function DashboardPage() {
  useDeviceStream()
  const { data: rooms, isPending, isError, refetch } = useRooms()

  return (
    <div className="min-h-svh bg-slate-50">
      <Header />
      <main className="mx-auto max-w-6xl space-y-8 px-4 py-6">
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
        {rooms?.map((room) => (
          <section key={room.id} aria-labelledby={`room-${room.id}`} className="space-y-3">
            <h2 id={`room-${room.id}`} className="text-lg font-semibold text-slate-900">
              {room.name}
            </h2>
            {room.devices.length === 0 ? (
              <p className="text-sm text-slate-500">Bu odada cihaz yok.</p>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {room.devices.map((device) => (
                  <DeviceCard key={device.id} device={device} />
                ))}
              </div>
            )}
          </section>
        ))}
      </main>
    </div>
  )
}
