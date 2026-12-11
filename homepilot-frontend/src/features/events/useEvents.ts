import { useInfiniteQuery, type InfiniteData, type QueryClient } from '@tanstack/react-query'
import { api } from '../../api/client'
import type { EventPage } from '../../api/types'

export const EVENTS_KEY = ['events'] as const
const PAGE_SIZE = 50

type Pages = InfiniteData<EventPage, number | undefined>

function fetchEventPage(deviceId: number | undefined, before: number | undefined) {
  const params = new URLSearchParams()
  if (deviceId !== undefined) params.set('deviceId', String(deviceId))
  if (before !== undefined) params.set('before', String(before))
  params.set('limit', String(PAGE_SIZE))
  return api<EventPage>(`/events?${params}`)
}

/** En yeni olaylar önce; sonraki sayfa son olayın id'sinden geriye (imleç). */
export function useEvents(deviceId?: number) {
  return useInfiniteQuery({
    queryKey: [...EVENTS_KEY, deviceId ?? 'all'],
    initialPageParam: undefined as number | undefined,
    queryFn: ({ pageParam }) => fetchEventPage(deviceId, pageParam),
    getNextPageParam: (page) => page.nextBefore ?? undefined,
  })
}

/**
 * Yeni olayları yalnızca en yeni sayfayı isteyerek ekler; açılmış eski sayfalar yeniden
 * istenmez. Arada 50'den fazla olay kaçmışsa liste ilk sayfaya döner.
 */
export function mergeNewest(data: Pages, head: EventPage): Pages {
  const [first, ...rest] = data.pages
  const newestKnown = first.items[0]?.id ?? 0
  const headOldest = head.items.at(-1)?.id
  if (head.nextBefore !== null && headOldest !== undefined && headOldest > newestKnown) {
    return { pages: [head], pageParams: [undefined] }
  }
  const fresh = head.items.filter((e) => e.id > newestKnown)
  if (fresh.length === 0) return data
  return {
    pages: [{ ...first, items: [...fresh, ...first.items] }, ...rest],
    pageParams: data.pageParams,
  }
}

/** Cihaz değişince önbellekteki olay listelerini tazeler. */
export async function refreshEvents(queryClient: QueryClient) {
  const queries = queryClient.getQueryCache().findAll({ queryKey: EVENTS_KEY })
  await Promise.all(
    queries.map(async (query) => {
      const data = query.state.data as Pages | undefined
      if (!data || data.pages.length <= 1) {
        await queryClient.invalidateQueries({ queryKey: query.queryKey, exact: true })
        return
      }
      const device = query.queryKey[1]
      const head = await fetchEventPage(typeof device === 'number' ? device : undefined, undefined)
      queryClient.setQueryData<Pages>(query.queryKey, (current) =>
        current ? mergeNewest(current, head) : current,
      )
    }),
  )
}
