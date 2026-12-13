import {
  Activity,
  DoorOpen,
  Droplet,
  Droplets,
  Flame,
  Refrigerator,
  Siren,
  Sun,
  Thermometer,
  type LucideIcon,
  BatteryMedium,
} from 'lucide-react'
import type { Sensor } from '../../api/types'
import { formatNumber } from './useSensors'

interface Chip {
  key: number
  title: string
  text: string
  icon: LucideIcon
  alert?: boolean
  /** Gaz, duman, su kaçağı: dolu kırmızı rozet, ekran okuyucuya hemen duyurulur */
  alarm?: boolean
}

/** Buzdolabının sensörleri oda sıcaklığı ya da pencere değildir. */
const isFridge = (s: Sensor) => s.name.startsWith('Buzdolabı')

const ALARMS = {
  GAS: { text: 'Gaz algılandı', icon: Flame },
  SMOKE: { text: 'Duman algılandı', icon: Siren },
  WATER_LEAK: { text: 'Su kaçağı', icon: Droplet },
} as const

function toChip(s: Sensor): Chip | null {
  switch (s.type) {
    case 'TEMPERATURE':
      if (isFridge(s))
        return {
          key: s.id,
          title: s.name,
          text: `Buzdolabı ${formatNumber(s.value, 1)} °C`,
          icon: Refrigerator,
        }
      return { key: s.id, title: s.name, text: `${formatNumber(s.value, 1)} °C`, icon: Thermometer }
    case 'HUMIDITY':
      return { key: s.id, title: s.name, text: `%${formatNumber(s.value, 0)}`, icon: Droplets }
    case 'MOTION':
      return s.value >= 0.5 ? { key: s.id, title: s.name, text: 'Hareket var', icon: Activity } : null
    case 'CONTACT':
      if (s.value < 0.5) return null
      if (isFridge(s))
        return { key: s.id, title: s.name, text: 'Buzdolabı açık', icon: Refrigerator, alert: true }
      return {
        key: s.id,
        title: s.name,
        text: s.name.includes('Kapı') ? 'Kapı açık' : 'Pencere açık',
        icon: DoorOpen,
        alert: true,
      }
    case 'ENERGY':
      return null
    case 'SOLAR':
      return s.value >= 1
        ? { key: s.id, title: s.name, text: `Güneş ${formatNumber(s.value / 1000, 1)} kW`, icon: Sun }
        : null
    case 'BATTERY':
      return { key: s.id, title: s.name, text: `Batarya %${formatNumber(s.value, 0)}`, icon: BatteryMedium }
    case 'GAS':
    case 'SMOKE':
    case 'WATER_LEAK':
      return s.value >= 0.5 ? { key: s.id, title: s.name, ...ALARMS[s.type], alert: true, alarm: true } : null
  }
}

/** Oda sensörlerinin kısa özeti: sıcaklık, nem ve yalnızca dikkat gerektiren durumlar. */
export function SensorChips({ sensors }: { sensors: Sensor[] }) {
  const all = sensors.map(toChip).filter((c): c is Chip => c !== null)
  const alarms = all.filter((c) => c.alarm)
  const chips = all.filter((c) => !c.alarm)
  if (all.length === 0) return null
  return (
    <>
      <div aria-live="assertive" className="contents">
        {alarms.map(({ key, title, text, icon: Icon }) => (
          <span
            key={key}
            title={title}
            className="inline-flex items-center gap-1.5 rounded-full bg-red-600 px-2.5 py-0.5 text-[13px] font-medium text-white"
          >
            <Icon size={14} strokeWidth={1.75} aria-hidden />
            <span data-alert="true">{text}</span>
          </span>
        ))}
      </div>
      {chips.length > 0 && (
        <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px]" aria-label="Sensörler">
          {chips.map(({ key, title, text, icon: Icon, alert }) => (
            <li
              key={key}
              title={title}
              className={`flex items-center gap-1.5 ${alert ? 'text-red-700' : 'text-neutral-500'}`}
            >
              <Icon size={14} strokeWidth={1.5} aria-hidden />
              <span data-alert={alert ? 'true' : undefined} className={alert ? '' : 'tabular-nums'}>
                {text}
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
