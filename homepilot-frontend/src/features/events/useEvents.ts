import { useInfiniteQuery } from '@tanstack/react-query'
import { api } from '../../api/client'
import type { EventPage } from '../../api/types'

export const EVENTS_KEY = ['events'] as const
const PAGE_SIZE = 50

/** En yeni olaylar önce; sonraki sayfa son olayın id'sinden geriye (imleç). */
export function useEvents(deviceId?: number) {
  return useInfiniteQuery({
    queryKey: [...EVENTS_KEY, deviceId ?? 'all'],
    initialPageParam: undefined as number | undefined,
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams()
      if (deviceId !== undefined) params.set('deviceId', String(deviceId))
      if (pageParam !== undefined) params.set('before', String(pageParam))
      params.set('limit', String(PAGE_SIZE))
      return api<EventPage>(`/events?${params}`)
    },
    getNextPageParam: (page) => page.nextBefore ?? undefined,
  })
}
