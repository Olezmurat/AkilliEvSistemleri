import {
  Blinds,
  BatteryCharging,
  Bot,
  CookingPot,
  DoorClosed,
  Fan,
  Lightbulb,
  Monitor,
  Plug,
  Scissors,
  Refrigerator,
  Thermometer,
  WashingMachine,
  type LucideIcon,
  Lock,
} from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { MagicCard } from '@/components/ui/magic-card'
import type { Device, DeviceType } from '../../api/types'
import { useCanControl } from '../auth/useCanControl'
import { useDeviceCommand } from './useDeviceCommand'
import { CurtainControl } from './controls/CurtainControl'
import { LightControl } from './controls/LightControl'
import { LockControl } from './controls/LockControl'
import { PlugControl } from './controls/PlugControl'
import { ThermostatControl } from './controls/ThermostatControl'
import { OvenControl } from './controls/OvenControl'
import { WasherControl } from './controls/WasherControl'
import { FanControl } from './controls/FanControl'
import { VacuumControl } from './controls/VacuumControl'
import type { Send } from './controls/shared'
import { isLit } from './lit'
import { isMower } from './appliances'

const ICONS: Record<DeviceType, LucideIcon> = {
  LIGHT: Lightbulb,
  THERMOSTAT: Thermometer,
  CURTAIN: Blinds,
  PLUG: Plug,
  LOCK: DoorClosed,
  OVEN: CookingPot,
  WASHER: WashingMachine,
  FAN: Fan,
  VACUUM: Bot,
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
    case 'OVEN':
      return <OvenControl name={device.name} state={device.state} send={send} />
    case 'WASHER':
      return <WasherControl state={device.state} send={send} />
    case 'FAN':
      return <FanControl name={device.name} state={device.state} send={send} />
    case 'VACUUM':
      return <VacuumControl name={device.name} state={device.state} send={send} />
  }
}

/** Prizde takılı cihazın kendi ikonu: bilgisayar monitör, buzdolabı buzdolabı. */
const PLUG_ICONS: Record<'computer' | 'fridge' | 'charger' | 'mower', LucideIcon> = {
  computer: Monitor,
  fridge: Refrigerator,
  charger: BatteryCharging,
  mower: Scissors,
}

function plugKind(device: Device): keyof typeof PLUG_ICONS | undefined {
  if (device.type === 'VACUUM' && isMower(device.name)) return 'mower'
  if (device.type !== 'PLUG') return undefined
  if (/şarj/i.test(device.name)) return 'charger'
  if (/bilgisayar/i.test(device.name)) return 'computer'
  if (/buzdolab/i.test(device.name)) return 'fridge'
  return undefined
}

/** Kart girişi: odadaki sırasına göre 40 ms arayla, 8 px aşağıdan imza eğrisiyle yerine oturur. */
const ENTER = { duration: 0.32, ease: [0.2, 0, 0, 1] } as const

/**
 * @param roomTemp cihazın bulunduğu odanın sıcaklığı (termostat kartında gösterilir)
 * @param index odadaki sırası: giriş bu sırayla kademelenir
 */
export function DeviceCard({
  device,
  roomTemp,
  index = 0,
}: {
  device: Device
  roomTemp?: number
  index?: number
}) {
  const command = useDeviceCommand()
  const reduce = useReducedMotion()
  const kind = plugKind(device)
  const Icon = kind ? PLUG_ICONS[kind] : ICONS[device.type]
  const lit = isLit(device, roomTemp)
  const send: Send = (action, value) => command.mutate({ deviceId: device.id, action, value })
  const allowed = useCanControl(device)

  return (
    // Magic UI kartı: imlecin altında kenar amber lamba ışığıyla parlar, yüzeye hafif bir sıcaklık düşer.
    <motion.div
      initial={reduce ? false : { opacity: 0, y: 8, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      whileHover={reduce ? undefined : { y: -3 }}
      transition={{ ...ENTER, delay: reduce ? 0 : Math.min(index, 6) * 0.04 }}
      data-lit={lit || undefined}
      className="device-card rounded-xl"
    >
      <MagicCard
        className="h-full rounded-xl"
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
          {allowed ? (
            <Control device={device} roomTemp={roomTemp} send={send} />
          ) : (
            // çocuk hesabı: durumu görür, değiştiremez (sunucu da reddeder)
            <>
              <div inert className="pointer-events-none opacity-55 select-none">
                <Control device={device} roomTemp={roomTemp} send={send} />
              </div>
              <p className="flex items-center gap-1.5 text-[13px] text-neutral-500">
                <Lock size={13} aria-hidden /> Yalnızca kendi odanı kontrol edebilirsin
              </p>
            </>
          )}
          {command.isError && (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {command.error.message}
            </p>
          )}
        </article>
      </MagicCard>
    </motion.div>
  )
}
