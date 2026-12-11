import { Activity, DoorOpen, Droplets, Thermometer, type LucideIcon } from 'lucide-react'
import type { Sensor } from '../../api/types'
import { formatNumber } from './useSensors'

interface Chip {
  key: number
  title: string
  text: string
  icon: LucideIcon
  alert?: boolean
}

function toChip(s: Sensor): Chip | null {
  switch (s.type) {
    case 'TEMPERATURE':
      return { key: s.id, title: s.name, text: `${formatNumber(s.value, 1)} °C`, icon: Thermometer }
    case 'HUMIDITY':
      return { key: s.id, title: s.name, text: `%${formatNumber(s.value, 0)}`, icon: Droplets }
    case 'MOTION':
      return s.value >= 0.5 ? { key: s.id, title: s.name, text: 'Hareket var', icon: Activity } : null
    case 'CONTACT':
      if (s.value < 0.5) return null
      return {
        key: s.id,
        title: s.name,
        text: s.name.includes('Kapı') ? 'Kapı açık' : 'Pencere açık',
        icon: DoorOpen,
        alert: true,
      }
    case 'ENERGY':
      return null
  }
}

/** Oda sensörlerinin kısa özeti: sıcaklık, nem ve yalnızca dikkat gerektiren durumlar. */
export function SensorChips({ sensors }: { sensors: Sensor[] }) {
  const chips = sensors.map(toChip).filter((c): c is Chip => c !== null)
  if (chips.length === 0) return null
  return (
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
  )
}
