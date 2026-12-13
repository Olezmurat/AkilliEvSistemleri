import { Pencil, Trash2 } from 'lucide-react'
import type { User } from '../../api/types'
import { useToast } from '../../components/toast'
import { useRooms } from '../devices/useRooms'
import { useDeleteUser } from './useUsers'

const ROLE_LABELS = { OWNER: 'Ev sahibi', MEMBER: 'Üye', CHILD: 'Çocuk' } as const

export function UserList({ users, onEdit }: { users: User[]; onEdit: (user: User) => void }) {
  const { data: rooms } = useRooms()
  const remove = useDeleteUser()
  const toast = useToast()

  return (
    <ul className="divide-y divide-neutral-900/8 rounded-xl border border-neutral-900/8 bg-white">
      {users.map((user) => (
        <li key={user.id} className="flex flex-wrap items-center gap-4 px-5 py-4">
          <div className="min-w-0 flex-1 space-y-1">
            <p className={`font-medium ${user.enabled ? 'text-neutral-900' : 'text-neutral-500'}`}>
              {user.displayName}
            </p>
            <p className="flex flex-wrap gap-x-3 text-[13px] text-neutral-500">
              <span className="font-mono text-xs">@{user.username}</span>
              <span>
                {ROLE_LABELS[user.role]}
                {user.role === 'CHILD' && user.roomId != null && (
                  <> · {rooms?.find((r) => r.id === user.roomId)?.name ?? 'oda yok'}</>
                )}
              </span>
              {!user.enabled && <span>Kapalı</span>}
            </p>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onEdit(user)}
              className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-neutral-600 transition-colors duration-150 ease-out hover:bg-neutral-100 hover:text-neutral-900"
            >
              <Pencil size={14} aria-hidden /> Düzenle
            </button>
            <button
              type="button"
              onClick={() => {
                if (window.confirm(`‘${user.displayName}’ kullanıcısı silinsin mi?`)) {
                  remove.mutate(user.id, { onError: (e) => toast({ message: e.message, level: 'WARNING' }) })
                }
              }}
              className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-neutral-500 transition-colors duration-150 ease-out hover:bg-red-50 hover:text-red-700"
            >
              <Trash2 size={14} aria-hidden /> Sil
            </button>
          </div>
        </li>
      ))}
    </ul>
  )
}
