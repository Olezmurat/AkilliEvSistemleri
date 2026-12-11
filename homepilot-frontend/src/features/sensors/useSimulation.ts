import { useQuery } from '@tanstack/react-query'
import { api } from '../../api/client'
import type { SimulationStatus } from '../../api/types'

export const SIMULATION_KEY = ['simulation'] as const

export function useSimulation() {
  return useQuery({ queryKey: SIMULATION_KEY, queryFn: () => api<SimulationStatus>('/simulation') })
}
