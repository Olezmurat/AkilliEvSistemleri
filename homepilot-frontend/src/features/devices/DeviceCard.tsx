import { Blinds, DoorClosed, Lightbulb, Plug, Thermometer, type LucideIcon } from 'lucide-react'
import type { Device, DeviceType } from '../../api/types'
import { useDeviceCommand } from './useDeviceCommand'
import { CurtainControl } from './controls/CurtainControl'
import { LightControl } from './controls/LightControl'
import { LockControl } from './controls/LockControl'
import { PlugControl } from './controls/PlugControl'
import { ThermostatControl } from './controls/ThermostatControl'
import type { Send } from './controls/shared'
import { hvacStatus } from './hvac'

const ICONS: Record<DeviceType, LucideIcon> = {
  LIGHT: Lightbulb,
  THERMOSTAT: Thermometer,
  CURTAIN: Blinds,
  PLUG: Plug,
  LOCK: DoorClosed,
}

/**
 * "Işık yanıyor": cihaz şu an enerji harcıyor mu (lamba/priz açık, klima çalışıyor).
 * Perde ve kilit hiç yanmaz; açık bir kapı "aydınlık" görünmemeli.
 */
function isLit(device: Device, roomTemp?: number): boolean {
  switch (device.type) {
    case 'LIGHT':
    case 'PLUG':
      return device.state.on
    case 'THERMOSTAT': {
      const { mode, targetTemp } = device.state
      if (roomTemp === undefined) return mode !== 'OFF'
      const status = hvacStatus(roomTemp, mode, targetTemp)
      return status === 'Isıtıyor' || status === 'Soğutuyor'
    }
    case 'CURTAIN':
    case 'LOCK':
      return false
  }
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
    <article className="space-y-4 rounded-xl border border-neutral-900/8 bg-white p-5">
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
  )
}
