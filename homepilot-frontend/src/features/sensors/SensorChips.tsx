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
    <ul className="flex flex-wrap gap-2" aria-label="Sensörler">
      {chips.map(({ key, title, text, icon: Icon, alert }) => (
        <li
          key={key}
          title={title}
          className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${
            alert ? 'bg-amber-50 text-amber-800' : 'bg-white text-slate-600 ring-1 ring-slate-200'
          }`}
        >
          <Icon size={14} aria-hidden />
          <span data-alert={alert ? 'true' : undefined}>{text}</span>
        </li>
      ))}
    </ul>
  )
}
