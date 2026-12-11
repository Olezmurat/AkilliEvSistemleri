import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../../api/client'
import type { Rule, RuleInput } from '../../api/types'

export const AUTOMATIONS_KEY = ['automations'] as const

export function useAutomations() {
  return useQuery({ queryKey: AUTOMATIONS_KEY, queryFn: () => api<Rule[]>('/automations') })
}

function replaceRule(rules: Rule[] | undefined, rule: Rule) {
  return rules?.map((r) => (r.id === rule.id ? rule : r))
}

export function useToggleRule() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, enabled }: { id: number; enabled: boolean }) =>
      api<Rule>(`/automations/${id}/enabled`, { method: 'PATCH', body: JSON.stringify({ enabled }) }),
    onSuccess: (rule) =>
      queryClient.setQueryData<Rule[]>(AUTOMATIONS_KEY, (rules) => replaceRule(rules, rule)),
  })
}

export function useDeleteRule() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => api<void>(`/automations/${id}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: AUTOMATIONS_KEY }),
  })
}

/** id varsa günceller (PUT), yoksa oluşturur (POST). */
export function useSaveRule() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, input }: { id?: number; input: RuleInput }) =>
      api<Rule>(id === undefined ? '/automations' : `/automations/${id}`, {
        method: id === undefined ? 'POST' : 'PUT',
        body: JSON.stringify(input),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: AUTOMATIONS_KEY }),
  })
}
