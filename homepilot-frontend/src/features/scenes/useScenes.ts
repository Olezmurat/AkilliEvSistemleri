import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../../api/client'
import type { Room, Scene, SceneRunResult } from '../../api/types'
import { replaceDevice, ROOMS_KEY } from '../devices/useRooms'

export const SCENES_KEY = ['scenes'] as const

export function useScenes() {
  return useQuery({ queryKey: SCENES_KEY, queryFn: () => api<Scene[]>('/scenes') })
}

/** Sahneyi çalıştırır ve dönen cihaz durumlarını önbelleğe yazar. */
export function useRunScene() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (scene: Scene) => api<SceneRunResult>(`/scenes/${scene.id}/run`, { method: 'POST' }),
    onSuccess: (result) => {
      queryClient.setQueryData<Room[]>(ROOMS_KEY, (rooms) =>
        result.applied.reduce((acc, device) => replaceDevice(acc, device, 0), rooms),
      )
    },
  })
}
