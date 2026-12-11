import type { ReactNode } from 'react'
import type { OutdoorProfile, SimulationSettings as Settings } from '../../api/types'
import { Segmented } from '../../components/Segmented'
import { useToast } from '../../components/toast'
import { Switch } from '../devices/controls/shared'
import { useSimulation } from '../sensors/useSimulation'
import { useUpdateSimulation } from './useSimulationSettings'

const SPEEDS = [1, 2, 5, 10, 30, 60] as const

const SEASONS: { value: OutdoorProfile; label: string; range: string }[] = [
  { value: 'KIS', label: 'Kış', range: '−2…6 °C' },
  { value: 'BAHAR', label: 'Bahar', range: '6…18 °C' },
  { value: 'YAZ', label: 'Yaz', range: '20…34 °C' },
  { value: 'SONBAHAR', label: 'Sonbahar', range: '8…16 °C' },
]

function Row({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 py-4">
      <div className="space-y-1">
        <p className="text-sm font-medium text-neutral-900">{label}</p>
        {hint && <p className="text-[13px] text-neutral-500">{hint}</p>}
      </div>
      {children}
    </div>
  )
}

/** Hız, duraklatma ve mevsim: her değişiklik hemen kaydedilir. */
export function SimulationSettings() {
  const { data: sim } = useSimulation()
  const update = useUpdateSimulation()
  const toast = useToast()

  if (!sim) return <p className="py-4 text-sm text-neutral-500">Yükleniyor…</p>

  const save = (patch: Partial<Settings>) =>
    update.mutate(
      { speed: sim.speed, paused: sim.paused, outdoorProfile: sim.outdoorProfile, ...patch },
      { onError: (e) => toast({ message: e.message, level: 'WARNING' }) },
    )
  const customSpeed = !SPEEDS.includes(sim.speed as (typeof SPEEDS)[number])

  return (
    <div className="divide-y divide-neutral-900/8">
      <Row label="Hız" hint="Simüle zamanın gerçek zamana oranı">
        <div className="flex items-center gap-3">
          {customSpeed && <span className="font-mono text-xs text-neutral-500">{sim.speed}×</span>}
          <Segmented
            label="Hız"
            value={customSpeed ? undefined : String(sim.speed)}
            onChange={(v) => save({ speed: Number(v) })}
            options={SPEEDS.map((s) => ({ value: String(s), label: `${s}×` }))}
          />
        </div>
      </Row>
      <Row label="Duraklat" hint="Saat ve sensörler durur; cihazlar kontrol edilebilir">
        <Switch checked={sim.paused} label="Simülasyonu duraklat" onChange={(paused) => save({ paused })} />
      </Row>
      <Row label="Mevsim" hint="Dış sıcaklığın gece ve gündüz aralığı">
        <Segmented
          label="Mevsim"
          layout="grid grid-cols-2 sm:flex"
          value={sim.outdoorProfile}
          onChange={(outdoorProfile) => save({ outdoorProfile })}
          options={SEASONS.map((s) => ({
            value: s.value,
            label: (
              <span className="flex items-baseline gap-2">
                {s.label}
                <span className="font-mono text-[11px] text-neutral-500">{s.range}</span>
              </span>
            ),
          }))}
        />
      </Row>
    </div>
  )
}
