import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../../api/client'
import type { SimulationStatus } from '../../api/types'
import { SIMULATION_KEY } from '../sensors/useSimulation'

export type ReadingRange = '1h' | '24h' | '7d'

export interface ReadingPoint {
  bucket: string
  avg: number
  min: number
  max: number
}

const RANGE_MS: Record<ReadingRange, number> = {
  '1h': 3600_000,
  '24h': 24 * 3600_000,
  '7d': 7 * 24 * 3600_000,
}

/** Aralık simüle saate göre hesaplanır (gerçek saat değil): sensör verileri simüle zamanla damgalanır. */
export function useReadings(sensorId: number | undefined, range: ReadingRange) {
  const queryClient = useQueryClient()
  return useQuery({
    queryKey: ['readings', sensorId, range],
    enabled: sensorId !== undefined,
    refetchInterval: 60_000,
    queryFn: async () => {
      const sim = await queryClient.fetchQuery({
        queryKey: SIMULATION_KEY,
        queryFn: () => api<SimulationStatus>('/simulation'),
        staleTime: 5_000,
      })
      const to = new Date(sim.simTime)
      const from = new Date(to.getTime() - RANGE_MS[range])
      const params = new URLSearchParams({ from: from.toISOString(), to: sim.simTime })
      return api<ReadingPoint[]>(`/sensors/${sensorId}/readings?${params}`)
    },
  })
}
