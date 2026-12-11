import { useState, type ReactNode } from 'react'
import { Header } from '../components/Header'
import { EnergyChart } from '../features/history/EnergyChart'
import { formatKwh } from '../features/history/format'
import { SensorChart } from '../features/history/SensorChart'
import { useEnergySummary, type EnergyPeriod } from '../features/history/useEnergySummary'
import { useReadings, type ReadingRange } from '../features/history/useReadings'
import { useSensors } from '../features/sensors/useSensors'

function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: { value: T; label: string }[]
  value: T
  onChange: (v: T) => void
}) {
  return (
    <div role="group" aria-label={label} className="flex gap-1 rounded-lg bg-slate-100 p-1 text-sm">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={`rounded-md px-3 py-1 font-medium ${
            value === o.value ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

function Card({ title, actions, children }: { title: string; actions: ReactNode; children: ReactNode }) {
  return (
    <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
        <div className="flex flex-wrap items-center gap-3">{actions}</div>
      </div>
      {children}
    </section>
  )
}

const Muted = ({ children }: { children: ReactNode }) => (
  <p className="py-12 text-center text-sm text-slate-500">{children}</p>
)

export default function HistoryPage() {
  const { data: sensors } = useSensors()
  const chartable = sensors?.filter((s) => s.type === 'TEMPERATURE' || s.type === 'HUMIDITY') ?? []
  const [selectedId, setSelectedId] = useState<number>()
  const [range, setRange] = useState<ReadingRange>('24h')
  const [period, setPeriod] = useState<EnergyPeriod>('day')

  const sensor = chartable.find((s) => s.id === selectedId) ?? chartable[0]
  const readings = useReadings(sensor?.id, range)
  const energy = useEnergySummary(period)

  return (
    <div className="min-h-svh bg-slate-50">
      <Header />
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6">
        <Card
          title="Sensör geçmişi"
          actions={
            <>
              <label className="flex items-center gap-2 text-sm text-slate-600">
                Sensör
                <select
                  value={sensor?.id ?? ''}
                  onChange={(e) => setSelectedId(Number(e.target.value))}
                  className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-slate-900"
                >
                  {chartable.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>
              <Segmented
                label="Aralık"
                value={range}
                onChange={setRange}
                options={[
                  { value: '24h', label: '24 saat' },
                  { value: '7d', label: '7 gün' },
                ]}
              />
            </>
          }
        >
          {readings.isPending ? (
            <Muted>Yükleniyor…</Muted>
          ) : readings.isError ? (
            <Muted>Ölçümler yüklenemedi.</Muted>
          ) : readings.data.length === 0 ? (
            <Muted>Henüz ölçüm yok</Muted>
          ) : (
            <SensorChart points={readings.data} unit={sensor?.unit ?? ''} range={range} />
          )}
        </Card>

        <Card
          title="Enerji tüketimi"
          actions={
            <>
              {energy.data && (
                <span className="text-lg font-semibold tabular-nums text-slate-900">
                  {formatKwh(energy.data.totalKwh)} kWh
                </span>
              )}
              <Segmented
                label="Dönem"
                value={period}
                onChange={setPeriod}
                options={[
                  { value: 'day', label: 'Son 24 saat' },
                  { value: 'week', label: 'Son 7 gün' },
                ]}
              />
            </>
          }
        >
          {energy.isPending ? (
            <Muted>Yükleniyor…</Muted>
          ) : energy.isError ? (
            <Muted>Enerji verisi yüklenemedi.</Muted>
          ) : energy.data.buckets.length === 0 ? (
            <Muted>Henüz enerji verisi yok</Muted>
          ) : (
            <EnergyChart summary={energy.data} />
          )}
        </Card>
      </main>
    </div>
  )
}
