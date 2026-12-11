import type { ReactNode } from 'react'
export function ChartTooltip({ label, rows }: { label: string; rows: { name: string; value: ReactNode }[] }) {
  return (
    <div className="rounded-lg border border-neutral-900/8 bg-white px-3 py-2 text-xs shadow-[0_8px_24px_rgba(0,0,0,0.08)]">
      <p className="mb-1 text-neutral-500">{label}</p>
      {rows.map((r) => (
        <p key={r.name} className="flex justify-between gap-4">
          <span className="text-neutral-500">{r.name}</span>
          <span className="font-mono text-neutral-900 tabular-nums">{r.value}</span>
        </p>
      ))}
    </div>
  )
}
