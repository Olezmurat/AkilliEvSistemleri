import { Monitor, Moon, Sun } from 'lucide-react'
import { Popover } from '../../components/Popover'
import { Segmented } from '../../components/Segmented'
import { useTheme, type ThemeChoice } from './useTheme'

const OPTIONS: { value: ThemeChoice; label: string }[] = [
  { value: 'system', label: 'Sistem' },
  { value: 'light', label: 'Açık' },
  { value: 'dark', label: 'Koyu' },
]

/** Başlıktaki tema seçimi: Sistem / Açık / Koyu; seçim bu cihazda saklanır. */
export function ThemeMenu() {
  const { choice, resolved, setChoice } = useTheme()
  const Icon = choice === 'system' ? Monitor : resolved === 'dark' ? Moon : Sun
  return (
    <Popover label="Tema" icon={<Icon size={18} strokeWidth={1.5} aria-hidden />} width="w-auto">
      <div className="flex flex-col gap-3">
        <h2 className="font-medium text-neutral-900">Tema</h2>
        <Segmented label="Tema seçimi" options={OPTIONS} value={choice} onChange={setChoice} />
      </div>
    </Popover>
  )
}
