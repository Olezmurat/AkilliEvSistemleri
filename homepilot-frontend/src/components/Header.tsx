import { useMutation, useQueryClient } from '@tanstack/react-query'
import { House, LogOut } from 'lucide-react'
import { NavLink } from 'react-router'
import { api } from '../api/client'
import { ME_KEY, useMe } from '../features/auth/useMe'
import { NotificationMenu } from '../features/push/NotificationMenu'
import { ThemeMenu } from '../features/theme/ThemeMenu'
import { unsubscribeThisDevice } from '../features/push/usePush'

export function Header() {
  const { data: me } = useMe()
  const queryClient = useQueryClient()
  const logout = useMutation({
    mutationFn: async () => {
      await unsubscribeThisDevice()
      await api<void>('/auth/logout', { method: 'POST' })
    },
    onSettled: () => {
      queryClient.clear()
      queryClient.setQueryData(ME_KEY, null)
    },
  })

  return (
    <header className="sticky top-0 z-10 border-b border-neutral-900/8 bg-neutral-50/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-8">
        <div className="flex items-center gap-2">
          <span className="text-neutral-900">
            <House size={18} strokeWidth={1.5} aria-hidden />
          </span>
          <span className="text-base font-medium text-neutral-900">HomePilot</span>
          <nav aria-label="Ana gezinme" className="ml-6 flex gap-1 text-sm">
            {[
              { to: '/', label: 'Pano' },
              { to: '/grafikler', label: 'Geçmiş' },
              { to: '/otomasyonlar', label: 'Otomasyonlar' },
              ...(me?.role === 'OWNER' ? [{ to: '/ayarlar', label: 'Ayarlar' }] : []),
            ].map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                end
                className={({ isActive }) =>
                  `rounded-lg px-3 py-1.5 transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-neutral-900 ${
                    isActive
                      ? 'bg-neutral-900/6 font-medium text-neutral-900'
                      : 'text-neutral-500 hover:text-neutral-900'
                  }`
                }
              >
                {l.label}
              </NavLink>
            ))}
          </nav>
        </div>
        <div className="flex items-center gap-3 text-sm">
          <span className="hidden text-neutral-500 sm:inline">{me?.displayName}</span>
          <ThemeMenu />
          <NotificationMenu />
          <button
            type="button"
            onClick={() => logout.mutate()}
            className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-neutral-500 transition-colors duration-150 ease-out hover:bg-neutral-900/6 hover:text-neutral-900"
          >
            <LogOut size={16} strokeWidth={1.5} aria-hidden /> Çıkış
          </button>
        </div>
      </div>
    </header>
  )
}
