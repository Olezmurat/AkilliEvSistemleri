import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { formatNumber } from '../sensors/useSensors'
import { formatDayTime, formatTime } from './format'
import type { ReadingPoint, ReadingRange } from './useReadings'

/** Ortalama çizgi, min–max aralığı açık renkli alan. */
export function SensorChart({
  points,
  unit,
  range,
}: {
  points: ReadingPoint[]
  unit: string
  range: ReadingRange
}) {
  const data = points.map((p) => ({ ...p, band: [p.min, p.max] as [number, number] }))
  const tick = range === '24h' ? formatTime : formatDayTime
  const value = (v: number) => `${formatNumber(v, 1)} ${unit}`.trim()

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer>
        <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="#e2e8f0" vertical={false} />
          <XAxis
            dataKey="bucket"
            tickFormatter={tick}
            minTickGap={40}
            tick={{ fontSize: 12, fill: '#64748b' }}
          />
          <YAxis
            domain={['auto', 'auto']}
            width={48}
            tickFormatter={(v: number) => formatNumber(v, 0)}
            tick={{ fontSize: 12, fill: '#64748b' }}
          />
          <Tooltip
            labelFormatter={(l) => formatDayTime(String(l))}
            formatter={(v, name) =>
              name === 'Aralık' && Array.isArray(v)
                ? [`${value(Number(v[0]))} – ${value(Number(v[1]))}`, name]
                : [value(Number(v)), name]
            }
          />
          <Area
            dataKey="band"
            name="Aralık"
            stroke="none"
            fill="#bfdbfe"
            fillOpacity={0.6}
            isAnimationActive={false}
          />
          <Line
            dataKey="avg"
            name="Ortalama"
            stroke="#1d4ed8"
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  )
}
