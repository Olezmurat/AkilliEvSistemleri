import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../../api/client'
import type { SimulationSettings, SimulationStatus } from '../../api/types'
import { SIMULATION_KEY } from '../sensors/useSimulation'

/** Ayarları kaydeder; yanıt doğrudan simülasyon önbelleğine yazılır (pano saati de güncellenir). */
export function useUpdateSimulation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (settings: SimulationSettings) =>
      api<SimulationStatus>('/simulation', { method: 'PUT', body: JSON.stringify(settings) }),
    onSuccess: (status) => queryClient.setQueryData(SIMULATION_KEY, status),
  })
}
