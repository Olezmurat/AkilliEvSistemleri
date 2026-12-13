import { useMutation, useQueryClient } from '@tanstack/react-query'
import { House, LogOut } from 'lucide-react'
import { NavPill } from './NavPill'
import { NavLink } from 'react-router'
import { api } from '../api/client'
import { ME_KEY, useMe } from '../features/auth/useMe'
import { usePasswordResetRequests } from '../features/settings/useUsers'
import { NotificationMenu } from '../features/push/NotificationMenu'
import { ThemeToggle } from '../features/theme/ThemeToggle'
import { unsubscribeThisDevice } from '../features/push/usePush'

export function Header() {
  const { data: me } = useMe()
  const resetRequests = usePasswordResetRequests(me?.role === 'OWNER').length
  const queryClient = useQueryClient()
  const logout = useMutation({
    mutationFn: async () => {
      await unsubscribeThisDevice()
      await api<void>('/auth/logout', { method: 'POST' })
    },
    onSettled: () => {
      // Önce oturumun kapandığı yazılır: oturum koruması bu sorguyu dinler ve giriş sayfasına döner.
      // clear() önce çalışsaydı sorguyu önbellekten siler, koruma değişikliği hiç görmezdi.
      queryClient.setQueryData(ME_KEY, null)
      queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== ME_KEY[0] })
    },
  })

  return (
    <header className="sticky top-0 z-10 border-b border-neutral-900/8 bg-neutral-50/90 backdrop-blur">
      {/* Dar ekranda iki satır: üstte marka ve ikonlar, altta yana kaydırılabilen gezinme */}
      <div className="mx-auto flex max-w-7xl flex-wrap items-center px-4 sm:px-8 md:h-14 md:flex-nowrap md:gap-6">
        <div className="flex h-14 items-center gap-2 md:h-auto">
          <span className="text-neutral-900">
            <House size={18} strokeWidth={1.5} aria-hidden />
          </span>
          <span className="text-base font-medium text-neutral-900">HomePilot</span>
        </div>
        <nav
          aria-label="Ana gezinme"
          className="order-last -mx-4 flex w-[calc(100%+2rem)] gap-1 overflow-x-auto px-4 pb-2 text-sm whitespace-nowrap md:order-none md:mx-0 md:w-auto md:overflow-visible md:p-0"
        >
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
                `relative shrink-0 rounded-lg px-3 py-1.5 transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-neutral-900 ${
                  isActive ? 'font-medium text-neutral-900' : 'text-neutral-500 hover:text-neutral-900'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && <NavPill />}
                  <span className="relative">{l.label}</span>
                  {l.to === '/ayarlar' && resetRequests > 0 && (
                    <>
                      <span aria-hidden className="lamp-dot absolute top-1 right-1" />
                      <span className="sr-only"> ({resetRequests} şifre sıfırlama isteği)</span>
                    </>
                  )}
                </>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-1 text-sm">
          <span className="mr-2 hidden text-neutral-500 lg:inline">{me?.displayName}</span>
          <ThemeToggle />
          <NotificationMenu />
          <button
            type="button"
            aria-label="Çıkış"
            onClick={() => logout.mutate()}
            className="flex h-10 min-w-10 items-center justify-center gap-2 rounded-lg px-2 text-neutral-500 transition-colors duration-150 ease-out hover:bg-neutral-900/6 hover:text-neutral-900 focus-visible:outline-2 focus-visible:outline-neutral-900"
          >
            <LogOut size={16} strokeWidth={1.5} aria-hidden />
            <span className="hidden md:inline">Çıkış</span>
          </button>
        </div>
      </div>
    </header>
  )
}
