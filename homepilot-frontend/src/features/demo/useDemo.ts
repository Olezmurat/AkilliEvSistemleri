import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api, ApiError } from '../../api/client'
import type { DemoState } from '../../api/types'
import { useMe } from '../auth/useMe'

export const DEMO_KEY = ['demo'] as const

/**
 * Sunum modu (yalnızca sunucu `sunum` profiliyle açıldıysa ve oturum ev sahibininse). Sunucu 404
 * dönerse sunum modu yoktur; bir daha sorulmaz.
 */
export function useDemo() {
  const { data: me } = useMe()
  const owner = me?.role === 'OWNER'
  const queryClient = useQueryClient()
  const query = useQuery({
    queryKey: DEMO_KEY,
    enabled: owner,
    retry: false,
    staleTime: Infinity,
    queryFn: async (): Promise<DemoState | null> => {
      try {
        return await api<DemoState>('/demo')
      } catch (e) {
        if (e instanceof ApiError && e.status === 404) return null
        throw e
      }
    },
  })

  const post = async (path: 'start' | 'next' | 'stop') => {
    const s = await api<DemoState>(`/demo/${path}`, { method: 'POST' })
    queryClient.setQueryData(DEMO_KEY, s)
    return s
  }

  return {
    available: owner && query.data != null,
    state: query.data ?? undefined,
    start: () => post('start'),
    next: () => post('next'),
    stop: () => post('stop'),
  }
}
