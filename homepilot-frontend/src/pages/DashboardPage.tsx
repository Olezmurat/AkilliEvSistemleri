import { BlurFade } from '@/components/ui/blur-fade'
import { Header } from '../components/Header'
import { DeviceCard } from '../features/devices/DeviceCard'
import { useMe } from '../features/auth/useMe'
import { useRooms } from '../features/devices/useRooms'
import { HouseView } from '../features/house3d/HouseView'
import { SceneBar } from '../features/scenes/SceneBar'
import { HouseSummary } from '../features/sensors/HouseSummary'
import { SensorChips } from '../features/sensors/SensorChips'

export function DashboardPage() {
  const { data: allRooms, isPending, isError, refetch } = useRooms()
  const { data: me } = useMe()
  const child = me?.role === 'CHILD'
  // çocuk hesabında kendi odası en üstte
  const rooms =
    child && allRooms
      ? [...allRooms].sort((a, b) => Number(b.id === me.roomId) - Number(a.id === me.roomId))
      : allRooms

  return (
    <div className="min-h-svh app-bg">
      <Header />
      <main className="page-enter mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-8">
        <HouseSummary />
        {allRooms && allRooms.length > 0 && <HouseView rooms={allRooms} />}
        {/* sahneler evin tamamını değiştirir: çocuk hesabına gösterilmez */}
        {!child && <SceneBar />}
        {isPending && <p className="text-neutral-500">Ev yükleniyor…</p>}
        {isError && (
          <div role="alert" className="rounded-xl bg-red-50 p-4 text-red-700">
            Cihazlar yüklenemedi.{' '}
            <button type="button" className="font-medium underline" onClick={() => void refetch()}>
              Tekrar dene
            </button>
          </div>
        )}
        {rooms?.length === 0 && <p className="text-neutral-500">Henüz oda tanımlanmamış</p>}
        {rooms?.map((room, index) => {
          const roomTemp = room.sensors.find((s) => s.type === 'TEMPERATURE')?.value
          return (
            // Magic UI BlurFade: oda bölümleri ekrana girerken bulanıktan netleşerek yükselir
            <BlurFade key={room.id} inView delay={Math.min(index, 4) * 0.05} offset={8}>
              <section aria-labelledby={`room-${room.id}`} className="space-y-4">
                <div className="flex flex-wrap items-baseline gap-x-4 gap-y-2">
                  <h2 id={`room-${room.id}`} className="text-lg font-medium text-neutral-900">
                    {room.name}
                  </h2>
                  <SensorChips sensors={room.sensors} />
                </div>
                {room.devices.length === 0 ? (
                  <p className="text-sm text-neutral-500">Bu odada cihaz yok</p>
                ) : (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {room.devices.map((device, i) => (
                      <DeviceCard key={device.id} device={device} roomTemp={roomTemp} index={i} />
                    ))}
                  </div>
                )}
              </section>
            </BlurFade>
          )
        })}
      </main>
    </div>
  )
}
