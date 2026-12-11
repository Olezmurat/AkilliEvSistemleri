import { useQuery } from '@tanstack/react-query'
import { api } from '../../api/client'

export type EnergyPeriod = 'day' | 'week'

export interface EnergySummary {
  period: EnergyPeriod
  totalKwh: number
  buckets: { start: string; kwh: number }[]
}

export function useEnergySummary(period: EnergyPeriod) {
  return useQuery({
    queryKey: ['energy', period],
    refetchInterval: 60_000,
    queryFn: () => api<EnergySummary>(`/energy/summary?period=${period}`),
  })
}
