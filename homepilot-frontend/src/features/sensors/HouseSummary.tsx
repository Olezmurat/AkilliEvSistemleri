import type { ReactNode } from 'react'
import { AnimatedNumber } from '../../components/AnimatedNumber'
import { formatNumber, useSensors } from './useSensors'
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
      <Stat label="Dış sıcaklık">{outdoor ? `${formatNumber(outdoor.value, 1)} °C` : '—'}</Stat>
      <Stat label="Toplam güç">
        {power ? <AnimatedNumber value={power.value} format={(n) => `${formatNumber(n, 0)} W`} /> : '—'}
      </Stat>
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
