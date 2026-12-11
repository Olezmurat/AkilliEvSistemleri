import { Blinds, DoorClosed, Lightbulb, Plug, Thermometer, type LucideIcon } from 'lucide-react'
import type { Device, DeviceType } from '../../api/types'
import { useDeviceCommand } from './useDeviceCommand'
import { CurtainControl } from './controls/CurtainControl'
import { LightControl } from './controls/LightControl'
import { LockControl } from './controls/LockControl'
import { PlugControl } from './controls/PlugControl'
import { ThermostatControl } from './controls/ThermostatControl'
import type { Send } from './controls/shared'

const ICONS: Record<DeviceType, LucideIcon> = {
  LIGHT: Lightbulb,
  THERMOSTAT: Thermometer,
  CURTAIN: Blinds,
  PLUG: Plug,
  LOCK: DoorClosed,
}

function isActive(device: Device): boolean {
  switch (device.type) {
    case 'LIGHT':
    case 'PLUG':
      return device.state.on
    case 'THERMOSTAT':
      return device.state.mode !== 'OFF'
    case 'CURTAIN':
      return device.state.position > 0
    case 'LOCK':
      return !device.state.locked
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
  const send: Send = (action, value) => command.mutate({ deviceId: device.id, action, value })

  return (
    <article className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-center gap-3">
        <span
          className={`rounded-xl p-2 ${isActive(device) ? 'bg-blue-50 text-blue-700' : 'bg-slate-100 text-slate-500'}`}
        >
          <Icon size={20} aria-hidden />
        </span>
        <h3 className="font-medium text-slate-900">{device.name}</h3>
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
