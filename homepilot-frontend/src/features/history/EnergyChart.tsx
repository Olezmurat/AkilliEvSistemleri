import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { AXIS_TICK, CURSOR_FILL, GRID_STROKE, LAMP, MUTED_BAR } from './chartTheme'
import { ChartTooltip } from './ChartTooltip'
import { formatDay, formatDayTime, formatKwh, formatTime, niceTicks } from './format'
import type { EnergySummary } from './useEnergySummary'

/** Dönemin dilimleri nötr; yalnızca içinde bulunulan son dilim lamba renginde. */
export function EnergyChart({ summary }: { summary: EnergySummary }) {
  const tick = summary.period === 'day' ? formatTime : formatDay
  const ticks = niceTicks(Math.max(0, ...summary.buckets.map((b) => b.kwh)))
  const last = summary.buckets.length - 1
  return (
    <div className="h-56 w-full">
      <ResponsiveContainer>
        <BarChart data={summary.buckets} margin={{ top: 8, right: 24, bottom: 0, left: 0 }}>
          <CartesianGrid stroke={GRID_STROKE} vertical={false} />
          <XAxis
            dataKey="start"
            tickFormatter={tick}
            minTickGap={24}
            tick={AXIS_TICK}
            tickLine={false}
            axisLine={false}
            tickMargin={8}
          />
          <YAxis
            width={48}
            ticks={ticks}
            domain={[0, ticks[ticks.length - 1]]}
            tickFormatter={formatKwh}
            tick={AXIS_TICK}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip
            cursor={{ fill: CURSOR_FILL }}
            content={({ active, payload }) => {
              const b = payload?.[0]?.payload as EnergySummary['buckets'][number] | undefined
              if (!active || !b) return null
              const label = summary.period === 'day' ? formatDayTime(b.start) : formatDay(b.start)
              return (
                <ChartTooltip label={label} rows={[{ name: 'Tüketim', value: `${formatKwh(b.kwh)} kWh` }]} />
              )
            }}
          />
          <Bar dataKey="kwh" radius={[3, 3, 0, 0]} isAnimationActive={false}>
            {summary.buckets.map((b, i) => (
              <Cell key={b.start} fill={i === last ? LAMP : MUTED_BAR} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
