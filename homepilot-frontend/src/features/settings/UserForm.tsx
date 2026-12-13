import { useState, type FormEvent, type ReactNode } from 'react'
import type { Role, User } from '../../api/types'
import { useRooms } from '../devices/useRooms'
import { useCreateUser, useUpdateUser } from './useUsers'

const input =
  'mt-2 block h-9 w-full rounded-lg border border-neutral-900/15 bg-white px-3 text-sm text-neutral-900 focus:border-neutral-500 focus:ring-2 focus:ring-neutral-900/10 focus:outline-none disabled:bg-neutral-100 disabled:text-neutral-500'

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block min-w-0 flex-1 text-[13px] text-neutral-600">
      {label}
      {children}
    </label>
  )
}

/** user verilirse düzenler, yoksa yeni kullanıcı oluşturur. */
export function UserForm({ user, onClose }: { user?: User; onClose: () => void }) {
  const create = useCreateUser()
  const updateUser = useUpdateUser()
  const [username, setUsername] = useState(user?.username ?? '')
  const [displayName, setDisplayName] = useState(user?.displayName ?? '')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<Role>(user?.role ?? 'MEMBER')
  const [enabled, setEnabled] = useState(user?.enabled ?? true)
  const { data: rooms } = useRooms()
  const indoor = rooms?.filter((r) => r.name !== 'Bahçe') ?? []
  const [roomId, setRoomId] = useState<number | null>(user?.roomId ?? null)
  const child = role === 'CHILD'
  // çocuk hesabında oda zorunlu; seçilmediyse ilk odayı (ya da adında "Çocuk" geçeni) öner
  const room = child
    ? (roomId ?? indoor.find((r) => /çocuk/i.test(r.name))?.id ?? indoor[0]?.id ?? null)
    : null
  const mutation = user ? updateUser : create
  const title = user ? 'Kullanıcıyı düzenle' : 'Yeni kullanıcı'

  function submit(e: FormEvent) {
    e.preventDefault()
    if (user) {
      updateUser.mutate(
        {
          id: user.id,
          input: { displayName, role, enabled, password: password === '' ? null : password, roomId: room },
        },
        { onSuccess: onClose },
      )
    } else {
      create.mutate({ username, displayName, password, role, roomId: room }, { onSuccess: onClose })
    }
  }

  return (
    <form
      aria-label={title}
      onSubmit={submit}
      className="space-y-5 rounded-xl border border-neutral-900/8 bg-white p-6"
    >
      <h3 className="text-base font-medium text-neutral-900">{title}</h3>
      <div className="flex flex-wrap gap-4">
        <Field label="Kullanıcı adı">
          <input
            className={input}
            value={username}
            disabled={user !== undefined}
            autoComplete="off"
            required
            onChange={(e) => setUsername(e.target.value)}
          />
        </Field>
        <Field label="Görünen ad">
          <input
            className={input}
            value={displayName}
            required
            onChange={(e) => setDisplayName(e.target.value)}
          />
        </Field>
      </div>
      <div className="flex flex-wrap gap-4">
        <Field label={user?.resetRequestedAt ? 'Yeni şifre (şifresini unuttu)' : 'Şifre'}>
          <input
            type="password"
            className={input}
            value={password}
            autoComplete="new-password"
            required={user === undefined || user.resetRequestedAt != null}
            autoFocus={user?.resetRequestedAt != null}
            placeholder={user ? 'Boş bırakılırsa değişmez' : 'En az 6 karakter'}
            onChange={(e) => setPassword(e.target.value)}
          />
        </Field>
        <Field label="Rol">
          <select className={input} value={role} onChange={(e) => setRole(e.target.value as Role)}>
            <option value="MEMBER">Üye</option>
            <option value="CHILD">Çocuk (yalnız kendi odası)</option>
            <option value="OWNER">Ev sahibi</option>
          </select>
        </Field>
      </div>
      {child && (
        <div className="flex flex-wrap gap-4">
          <Field label="Kullanabileceği oda">
            <select
              className={input}
              value={room ?? ''}
              required
              onChange={(e) => setRoomId(Number(e.target.value))}
            >
              {indoor.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </Field>
          <p className="min-w-0 flex-1 self-end pb-2 text-[13px] text-neutral-500">
            Evin geri kalanını görür ama değiştiremez; sahneleri çalıştıramaz.
          </p>
        </div>
      )}
      {user && (
        <label className="flex items-center gap-2 text-sm text-neutral-700">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => setEnabled(e.target.checked)}
            className="h-4 w-4 accent-neutral-900"
          />
          Hesap etkin
        </label>
      )}
      {mutation.isError && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {mutation.error.message}
        </p>
      )}
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={mutation.isPending}
          className="h-9 rounded-lg bg-neutral-900 px-4 text-sm font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] transition-colors duration-150 ease-out hover:bg-neutral-800 active:scale-[0.98] disabled:opacity-50"
        >
          Kaydet
        </button>
        <button
          type="button"
          onClick={onClose}
          className="h-9 rounded-lg px-4 text-sm font-medium text-neutral-600 transition-colors duration-150 ease-out hover:bg-neutral-100 hover:text-neutral-900"
        >
          Vazgeç
        </button>
      </div>
    </form>
  )
}
