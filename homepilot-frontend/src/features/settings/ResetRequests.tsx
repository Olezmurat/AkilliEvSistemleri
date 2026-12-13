import { KeyRound } from 'lucide-react'
import type { User } from '../../api/types'
import { useToast } from '../../components/toast'
import { useDismissReset } from './useUsers'

const time = new Intl.DateTimeFormat('tr-TR', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
})

/**
 * "Şifremi unuttum" istekleri. E-posta yok: ev sahibi yeni şifreyi belirler ve kişiye kendisi
 * söyler. Yeni şifre kaydedilince istek kendiliğinden kapanır.
 */
export function ResetRequests({
  users,
  onSetPassword,
}: {
  users: User[]
  onSetPassword: (user: User) => void
}) {
  const dismiss = useDismissReset()
  const toast = useToast()
  const pending = users.filter((u) => u.resetRequestedAt != null)
  if (pending.length === 0) return null

  return (
    <section
      aria-labelledby="reset-title"
      className="space-y-3 rounded-xl border border-lamp/30 bg-lamp/8 p-5"
    >
      <h3 id="reset-title" className="flex items-center gap-2 text-sm font-medium text-neutral-900">
        <KeyRound size={16} aria-hidden className="text-lamp-ink" />
        Şifre sıfırlama istekleri
      </h3>
      <p className="text-[13px] text-neutral-600">
        Bu kişiler şifresini unuttu. Yeni bir şifre belirle ve kendisine söyle; kaydedince istek kapanır.
      </p>
      <ul className="divide-y divide-neutral-900/8 rounded-lg border border-neutral-900/8 bg-white">
        {pending.map((user) => (
          <li key={user.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-neutral-900">{user.displayName}</p>
              <p className="text-[13px] text-neutral-500">
                <span className="font-mono text-xs">@{user.username}</span> ·{' '}
                {time.format(new Date(user.resetRequestedAt as string))}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSetPassword(user)}
              className="h-9 rounded-lg bg-neutral-900 px-3 text-sm font-medium text-white transition-colors duration-150 ease-out hover:bg-neutral-800"
            >
              Yeni şifre belirle
            </button>
            <button
              type="button"
              onClick={() =>
                dismiss.mutate(user.id, { onError: (e) => toast({ message: e.message, level: 'WARNING' }) })
              }
              className="h-9 rounded-lg px-3 text-sm text-neutral-600 transition-colors duration-150 ease-out hover:bg-neutral-100 hover:text-neutral-900"
            >
              Yoksay
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
