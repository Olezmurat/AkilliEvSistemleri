import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatNumber } from '../sensors/useSensors'
import { formatDay, formatDayTime, formatTime } from './format'
import type { EnergySummary } from './useEnergySummary'

export function EnergyChart({ summary }: { summary: EnergySummary }) {
  const tick = summary.period === 'day' ? formatTime : formatDay
  return (
    <div className="h-56 w-full">
      <ResponsiveContainer>
        <BarChart data={summary.buckets} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="#e2e8f0" vertical={false} />
          <XAxis
            dataKey="start"
            tickFormatter={tick}
            minTickGap={24}
            tick={{ fontSize: 12, fill: '#64748b' }}
          />
          <YAxis
            width={48}
            tickFormatter={(v: number) => formatNumber(v, 1)}
            tick={{ fontSize: 12, fill: '#64748b' }}
          />
          <Tooltip
            labelFormatter={(l) =>
              summary.period === 'day' ? formatDayTime(String(l)) : formatDay(String(l))
            }
            formatter={(v) => [`${formatNumber(Number(v), 2)} kWh`, 'Tüketim']}
          />
          <Bar dataKey="kwh" fill="#0f766e" radius={[4, 4, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
