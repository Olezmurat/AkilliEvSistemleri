import { useState, type ReactNode } from 'react'
import { NumberTicker } from '@/components/ui/number-ticker'
import { BatteryCharging, BatteryLow, BatteryMedium, BatteryFull } from 'lucide-react'
import { batteryStatus, formatHours, type BatteryMode } from './battery'
import { useSensors } from './useSensors'
import { useSimulation } from './useSimulation'

const timeFormat = new Intl.DateTimeFormat('tr-TR', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Europe/Istanbul',
})

function Stat({
  label,
  meta,
  note,
  className = '',
  children,
}: {
  label: string
  meta?: ReactNode
  /** Değerin altında küçük açıklama satırı */
  note?: ReactNode
  className?: string
  children: ReactNode
}) {
  return (
    <div className={`space-y-2 bg-white px-4 py-3.5 sm:px-6 sm:py-4 ${className}`}>
      <p className="text-[13px] text-neutral-500">{label}</p>
      <div className="flex items-baseline gap-3">
        <span className="text-[22px] leading-none sm:text-[28px] font-medium tabular-nums text-neutral-900">
          {children}
        </span>
        {meta}
      </div>
      {note && <p className="text-[13px] text-neutral-500">{note}</p>}
    </div>
  )
}

const COLS: Record<number, string> = { 3: 'sm:grid-cols-3', 4: 'lg:grid-cols-4', 5: 'lg:grid-cols-5' }

function BatteryIcon({ mode }: { mode: BatteryMode }) {
  const Icon =
    mode === 'charging'
      ? BatteryCharging
      : mode === 'full'
        ? BatteryFull
        : mode === 'reserve'
          ? BatteryLow
          : BatteryMedium
  return (
    <Icon
      size={18}
      strokeWidth={1.5}
      aria-hidden
      className={
        mode === 'charging' || mode === 'full'
          ? 'text-lamp-ink'
          : mode === 'reserve'
            ? 'text-red-600'
            : 'text-neutral-500'
      }
    />
  )
}

/** Canlı değer: ilk görünen değer olduğu gibi yazılır, sonraki değişikliklerde yeni değere akar (Magic UI). */
function Live({ value, decimals, unit }: { value: number; decimals: number; unit: string }) {
  const [first] = useState(value)
  return <NumberTicker value={value} startValue={first} decimalPlaces={decimals} suffix={unit} />
}

/** Evin geneli: dış sıcaklık, anlık toplam güç ve simüle saat. */
export function HouseSummary() {
  const { data: sensors } = useSensors()
  const { data: sim } = useSimulation()
  const outdoor = sensors?.find((s) => s.roomId === null && s.type === 'TEMPERATURE')
  const power = sensors?.find((s) => s.type === 'ENERGY')
  const solar = sensors?.find((s) => s.type === 'SOLAR')
  const battery = sensors?.find((s) => s.type === 'BATTERY')
  const status = battery ? batteryStatus(battery.value, solar?.value ?? 0, power?.value ?? 0) : null
  const count = 3 + (solar ? 1 : 0) + (battery ? 1 : 0)
  const live = sim !== undefined && !sim.paused

  return (
    <section
      aria-label="Ev özeti"
      // telefonda 2×2, geniş ekranda tek sıra; aradaki 1 px boşluk ayırıcı çizgi olur
      className={`grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-neutral-900/8 bg-neutral-900/8 ${COLS[count]}`}
    >
      <Stat label="Dış sıcaklık">
        {outdoor ? <Live value={outdoor.value} decimals={1} unit=" °C" /> : '—'}
      </Stat>
      <Stat label="Toplam güç">{power ? <Live value={power.value} decimals={0} unit=" W" /> : '—'}</Stat>
      {solar && (
        <Stat label="Güneş üretimi">
          <Live value={solar.value} decimals={0} unit=" W" />
        </Stat>
      )}
      <Stat
        label="Simülasyon saati"
        meta={
          <span className="flex items-center gap-2 font-mono text-xs text-neutral-500">
            {sim && sim.speed !== 1 && <span>{sim.speed}×</span>}
            {sim?.paused && <span className="font-sans text-[13px]">Duraklatıldı</span>}
            {live && <span className="lamp-dot" aria-hidden />}
          </span>
        }
      >
        {sim ? timeFormat.format(new Date(sim.simTime)) : '—'}
      </Stat>
      {battery && status && (
        // en sonda, telefonda tam satır: 2×2 ızgara bozulmasın, durum yazısı sığsın
        <Stat
          label="Ev bataryası"
          className="col-span-2 lg:col-span-1"
          meta={<BatteryIcon mode={status.mode} />}
          note={
            <>
              {status.label}
              {status.hours !== null && (
                <span className="tabular-nums">
                  {' · '}
                  {status.mode === 'charging'
                    ? `${formatHours(status.hours)} içinde dolar`
                    : `${formatHours(status.hours)} yeter`}
                </span>
              )}
            </>
          }
        >
          %<Live value={battery.value} decimals={0} unit="" />
        </Stat>
      )}
    </section>
  )
}
