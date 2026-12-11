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
import { AXIS_TICK, CURSOR_STROKE, GRID_STROKE, LAMP, LAMP_INK, SURFACE } from './chartTheme'
import { ChartTooltip } from './ChartTooltip'
import { axisDigits, formatDayTime, formatTime } from './format'
import type { ReadingPoint, ReadingRange } from './useReadings'

type Row = ReadingPoint & { band: [number, number] }

/** Ortalama yumuşak çizgi ve altında solan dolgu; min–max aralığı aynı rengin açık bandı. */
export function SensorChart({
  points,
  unit,
  range,
}: {
  points: ReadingPoint[]
  unit: string
  range: ReadingRange
}) {
  const data: Row[] = points.map((p) => ({ ...p, band: [p.min, p.max] }))
  const tick = range === '7d' ? formatDayTime : formatTime
  const digits = axisDigits(points)
  const value = (v: number) => `${formatNumber(v, 1)} ${unit}`.trim()

  return (
    <div className="h-80 w-full">
      <ResponsiveContainer>
        <ComposedChart data={data} margin={{ top: 8, right: 24, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id="sensor-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={LAMP} stopOpacity={0.18} />
              <stop offset="100%" stopColor={LAMP} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke={GRID_STROKE} vertical={false} />
          <XAxis
            dataKey="bucket"
            tickFormatter={tick}
            minTickGap={40}
            tick={AXIS_TICK}
            tickLine={false}
            axisLine={false}
            tickMargin={8}
          />
          <YAxis
            domain={['auto', 'auto']}
            allowDecimals={digits > 0}
            width={40}
            tickFormatter={(v: number) => formatNumber(v, digits)}
            tick={AXIS_TICK}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip
            cursor={{ stroke: CURSOR_STROKE }}
            content={({ active, payload }) => {
              const row = payload?.[0]?.payload as Row | undefined
              if (!active || !row) return null
              return (
                <ChartTooltip
                  label={formatDayTime(row.bucket)}
                  rows={[
                    { name: 'Ortalama', value: value(row.avg) },
                    { name: 'Aralık', value: `${value(row.min)} – ${value(row.max)}` },
                  ]}
                />
              )
            }}
          />
          <Area
            dataKey="avg"
            type="monotone"
            stroke="none"
            fill="url(#sensor-fill)"
            baseValue="dataMin"
            isAnimationActive={false}
          />
          <Area
            dataKey="band"
            name="Aralık"
            type="monotone"
            stroke="none"
            fill={LAMP}
            fillOpacity={0.2}
            isAnimationActive={false}
          />
          <Line
            dataKey="avg"
            name="Ortalama"
            type="monotone"
            stroke={LAMP_INK}
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 4, fill: LAMP_INK, stroke: SURFACE, strokeWidth: 2 }}
            isAnimationActive={false}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  )
}
