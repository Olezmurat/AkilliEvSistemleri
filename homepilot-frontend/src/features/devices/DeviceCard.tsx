import { Blinds, DoorClosed, Lightbulb, Plug, Thermometer, type LucideIcon } from 'lucide-react'
import { MagicCard } from '@/components/ui/magic-card'
import type { Device, DeviceType } from '../../api/types'
import { useDeviceCommand } from './useDeviceCommand'
import { CurtainControl } from './controls/CurtainControl'
import { LightControl } from './controls/LightControl'
import { LockControl } from './controls/LockControl'
import { PlugControl } from './controls/PlugControl'
import { ThermostatControl } from './controls/ThermostatControl'
import type { Send } from './controls/shared'
import { isLit } from './lit'

const ICONS: Record<DeviceType, LucideIcon> = {
  LIGHT: Lightbulb,
  THERMOSTAT: Thermometer,
  CURTAIN: Blinds,
  PLUG: Plug,
  LOCK: DoorClosed,
}

function Control({ device, roomTemp, send }: { device: Device; roomTemp?: number; send: Send }) {
  switch (device.type) {
    case 'LIGHT':
      return <LightControl name={device.name} state={device.state} send={send} />
    case 'THERMOSTAT':
      return <ThermostatControl state={device.state} roomTemp={roomTemp} send={send} />
    case 'CURTAIN':
      return <CurtainControl state={device.state} send={send} />
    case 'PLUG':
      return <PlugControl name={device.name} state={device.state} send={send} />
    case 'LOCK':
      return <LockControl state={device.state} send={send} />
  }
}

/** @param roomTemp cihazın bulunduğu odanın sıcaklığı (termostat kartında gösterilir) */
export function DeviceCard({ device, roomTemp }: { device: Device; roomTemp?: number }) {
  const command = useDeviceCommand()
  const Icon = ICONS[device.type]
  const lit = isLit(device, roomTemp)
  const send: Send = (action, value) => command.mutate({ deviceId: device.id, action, value })

  return (
    // Magic UI kartı: imlecin altında kenar amber lamba ışığıyla parlar, yüzeye hafif bir sıcaklık düşer.
    <MagicCard
      className="rounded-xl"
      gradientSize={220}
      gradientFrom="var(--color-lamp)"
      gradientTo="color-mix(in oklab, var(--color-lamp) 30%, transparent)"
      gradientColor="color-mix(in oklab, var(--color-lamp) 9%, transparent)"
      gradientOpacity={1}
    >
      <article className="space-y-4 p-5">
        <div className="flex items-center gap-2">
          <Icon
            size={18}
            strokeWidth={1.5}
            aria-hidden
            className={`shrink-0 transition-colors duration-150 ease-out ${lit ? 'text-lamp-ink' : 'text-neutral-400'}`}
          />
          <h3 className="flex-1 truncate text-[15px] font-medium text-neutral-900">{device.name}</h3>
          {lit && <span className="lamp-dot" aria-hidden />}
        </div>
        <Control device={device} roomTemp={roomTemp} send={send} />
        {command.isError && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {command.error.message}
          </p>
        )}
      </article>
    </MagicCard>
  )
}
