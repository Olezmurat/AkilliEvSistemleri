import { Plus } from 'lucide-react'
import { useState } from 'react'
import { Navigate } from 'react-router'
import type { User } from '../api/types'
import { Header } from '../components/Header'
import { useMe } from '../features/auth/useMe'
import { AccountSafety } from '../features/settings/AccountSafety'
import { ResetRequests } from '../features/settings/ResetRequests'
import { SimulationSettings } from '../features/settings/SimulationSettings'
import { UserForm } from '../features/settings/UserForm'
import { UserList } from '../features/settings/UserList'
import { useUsers } from '../features/settings/useUsers'

/** Yalnızca ev sahibi: simülasyon ayarları ve kullanıcılar. */
export default function SettingsPage() {
  const { data: me } = useMe()
  const users = useUsers(me?.role === 'OWNER')
  // null: kapalı, 'new': yeni kullanıcı, User: düzenlenen
  const [editing, setEditing] = useState<User | 'new' | null>(null)

  if (me && me.role !== 'OWNER') return <Navigate to="/" replace />

  return (
    <div className="min-h-svh app-bg">
      <Header />
      <main className="page-enter mx-auto max-w-7xl space-y-10 px-4 py-8 sm:px-8">
        <h1 className="text-2xl font-medium text-neutral-900">Ayarlar</h1>

        <section aria-labelledby="sim-title" className="space-y-2">
          <h2 id="sim-title" className="text-base font-medium text-neutral-900">
            Simülasyon
          </h2>
          <div className="rounded-xl border border-neutral-900/8 bg-white px-6">
            <SimulationSettings />
          </div>
        </section>

        {users.data && <AccountSafety users={users.data} />}

        <section aria-labelledby="users-title" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="users-title" className="text-base font-medium text-neutral-900">
              Kullanıcılar
            </h2>
            {editing === null && (
              <button
                type="button"
                onClick={() => setEditing('new')}
                className="flex h-9 items-center gap-2 rounded-lg bg-neutral-900 px-4 text-sm font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] transition-colors duration-150 ease-out hover:bg-neutral-800 active:scale-[0.98]"
              >
                <Plus size={16} aria-hidden /> Yeni kullanıcı
              </button>
            )}
          </div>
          {users.data && <ResetRequests users={users.data} onSetPassword={setEditing} />}
          {editing !== null && (
            <UserForm
              key={editing === 'new' ? 'new' : editing.id}
              user={editing === 'new' ? undefined : editing}
              onClose={() => setEditing(null)}
            />
          )}
          {users.isPending && <p className="text-sm text-neutral-500">Yükleniyor…</p>}
          {users.isError && (
            <p role="alert" className="rounded-xl bg-red-50 p-4 text-red-700">
              Kullanıcılar yüklenemedi
            </p>
          )}
          {users.data && <UserList users={users.data} onEdit={setEditing} />}
        </section>
      </main>
    </div>
  )
}
