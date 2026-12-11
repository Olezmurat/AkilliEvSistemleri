import { useMutation, useQueryClient } from '@tanstack/react-query'
import { House, LogOut } from 'lucide-react'
import { api } from '../api/client'
import { ME_KEY, useMe } from '../features/auth/useMe'

export function Header() {
  const { data: me } = useMe()
  const queryClient = useQueryClient()
  const logout = useMutation({
    mutationFn: () => api<void>('/auth/logout', { method: 'POST' }),
    onSettled: () => {
      queryClient.clear()
      queryClient.setQueryData(ME_KEY, null)
    },
  })

  return (
    <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="rounded-lg bg-[#10243b] p-1.5 text-white">
            <House size={18} aria-hidden />
          </span>
          <span className="font-semibold text-slate-900">HomePilot</span>
        </div>
        <div className="flex items-center gap-3 text-sm">
          <span className="text-slate-600">{me?.displayName}</span>
          <button
            type="button"
            onClick={() => logout.mutate()}
            className="flex items-center gap-1 rounded-lg px-2 py-1 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          >
            <LogOut size={16} aria-hidden /> Çıkış
          </button>
        </div>
      </div>
    </header>
  )
}
