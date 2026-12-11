import { useQuery } from '@tanstack/react-query'
import { api, UnauthorizedError } from '../../api/client'
import type { Me } from '../../api/types'

export const ME_KEY = ['me'] as const

/** Oturumdaki kullanıcı; giriş yapılmamışsa null. */
export function useMe() {
  return useQuery({
    queryKey: ME_KEY,
    queryFn: async (): Promise<Me | null> => {
      try {
        return await api<Me>('/auth/me')
      } catch (e) {
        if (e instanceof UnauthorizedError) return null
        throw e
      }
    },
    staleTime: Infinity,
  })
}
