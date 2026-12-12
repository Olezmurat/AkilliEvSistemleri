import { useState, type ReactNode } from 'react'
import { NumberTicker } from '@/components/ui/number-ticker'
import { useSensors } from './useSensors'
import { useSimulation } from './useSimulation'

const timeFormat = new Intl.DateTimeFormat('tr-TR', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Europe/Istanbul',
})

function Stat({ label, meta, children }: { label: string; meta?: ReactNode; children: ReactNode }) {
  return (
    <div className="space-y-2 px-5 py-4 sm:px-6">
      <p className="text-[13px] text-neutral-500">{label}</p>
      <div className="flex items-baseline gap-3">
        <span className="text-[28px] leading-none font-medium tabular-nums text-neutral-900">{children}</span>
        {meta}
      </div>
    </div>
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
  const live = sim !== undefined && !sim.paused

  return (
    <section
      aria-label="Ev özeti"
      className="grid grid-cols-1 divide-y divide-neutral-900/8 rounded-xl border border-neutral-900/8 bg-white sm:grid-cols-3 sm:divide-x sm:divide-y-0"
    >
      <Stat label="Dış sıcaklık">
        {outdoor ? <Live value={outdoor.value} decimals={1} unit=" °C" /> : '—'}
      </Stat>
      <Stat label="Toplam güç">{power ? <Live value={power.value} decimals={0} unit=" W" /> : '—'}</Stat>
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
    </section>
  )
}
