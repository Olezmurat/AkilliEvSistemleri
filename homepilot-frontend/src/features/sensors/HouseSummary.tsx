import { Clock, Thermometer, Zap } from 'lucide-react'
import type { ReactNode } from 'react'
import { formatNumber, useSensors } from './useSensors'
import { useSimulation } from './useSimulation'

const timeFormat = new Intl.DateTimeFormat('tr-TR', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Europe/Istanbul',
})

function Stat({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <span className="rounded-xl bg-slate-100 p-2 text-slate-600">{icon}</span>
      <div>
        <p className="text-xs text-slate-500">{label}</p>
        <div className="flex items-center gap-2 text-lg font-semibold tabular-nums text-slate-900">
          {children}
        </div>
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

  return (
    <section aria-label="Ev özeti" className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      <Stat icon={<Thermometer size={20} aria-hidden />} label="Dış sıcaklık">
        {outdoor ? `${formatNumber(outdoor.value, 1)} °C` : '—'}
      </Stat>
      <Stat icon={<Zap size={20} aria-hidden />} label="Toplam güç">
        {power ? `${formatNumber(power.value, 0)} W` : '—'}
      </Stat>
      <Stat icon={<Clock size={20} aria-hidden />} label="Simülasyon saati">
        {sim ? <span>{timeFormat.format(new Date(sim.simTime))}</span> : '—'}
        {sim && sim.speed !== 1 && (
          <span className="rounded-full bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-700">
            {sim.speed}×
          </span>
        )}
        {sim?.paused && (
          <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800">
            Duraklatıldı
          </span>
        )}
      </Stat>
    </section>
  )
}
