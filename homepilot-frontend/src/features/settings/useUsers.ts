import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../../api/client'
import type { Me, User, UserCreate, UserUpdate } from '../../api/types'
import { ME_KEY } from '../auth/useMe'

export const USERS_KEY = ['users'] as const

export function useUsers(enabled = true) {
  return useQuery({ queryKey: USERS_KEY, queryFn: () => api<User[]>('/users'), enabled })
}

export function useCreateUser() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: UserCreate) => api<User>('/users', { method: 'POST', body: JSON.stringify(input) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: USERS_KEY }),
  })
}

export function useUpdateUser() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, input }: { id: number; input: UserUpdate }) =>
      api<User>(`/users/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
    onSuccess: (user) => {
      void queryClient.invalidateQueries({ queryKey: USERS_KEY })
      // Kendi kaydını düzenleyen ev sahibinin adı ve rolü hemen güncellenir (rolünü düşürdüyse
      // Ayarlar kapanır).
      if (queryClient.getQueryData<Me | null>(ME_KEY)?.id === user.id) {
        void queryClient.invalidateQueries({ queryKey: ME_KEY })
      }
    },
  })
}

/** Owner'ın panoda istekleri görmesi için liste arada bir yenilenir. */
export function usePasswordResetRequests(enabled: boolean) {
  const users = useQuery({
    queryKey: USERS_KEY,
    queryFn: () => api<User[]>('/users'),
    enabled,
    refetchInterval: 60_000,
  })
  return users.data?.filter((u) => u.resetRequestedAt != null) ?? []
}

export function useDismissReset() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => api<void>(`/users/${id}/reset-request`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: USERS_KEY }),
  })
}

export function useDeleteUser() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => api<void>(`/users/${id}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: USERS_KEY }),
  })
}
