import { useState, type FormEvent } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Navigate, useNavigate } from 'react-router'
import { House } from 'lucide-react'
import { api } from '../../api/client'
import type { Me } from '../../api/types'
import { ME_KEY, useMe } from './useMe'

export function LoginPage() {
  const { data: me } = useMe()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')

  const login = useMutation({
    mutationFn: () =>
      api<Me>('/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) }),
    onSuccess: (user) => {
      queryClient.setQueryData(ME_KEY, user)
      navigate('/', { replace: true })
    },
  })

  if (me) {
    return <Navigate to="/" replace />
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    login.mutate()
  }

  return (
    <main className="flex min-h-svh items-center justify-center bg-neutral-50 px-4">
      <form
        onSubmit={submit}
        className="w-full max-w-sm space-y-5 rounded-2xl border border-neutral-900/8 bg-white p-8 shadow-[0_8px_24px_rgba(0,0,0,0.06)]"
      >
        <div className="space-y-1 pb-2">
          <span className="flex items-center gap-2 text-neutral-900">
            <House size={18} strokeWidth={1.5} aria-hidden />
            <span className="text-base font-medium">HomePilot</span>
          </span>
          <h1 className="pt-4 text-2xl font-medium text-neutral-900">Evine giriş yap</h1>
        </div>

        <label className="block text-sm text-neutral-600">
          Kullanıcı adı
          <input
            className="mt-2 block h-11 w-full rounded-lg border border-neutral-900/15 px-3 py-2 text-base focus:border-neutral-500 focus:outline-none focus:ring-2 focus:ring-neutral-900/10"
            autoComplete="username"
            required
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />
        </label>

        <label className="block text-sm text-neutral-600">
          Şifre
          <input
            type="password"
            className="mt-2 block h-11 w-full rounded-lg border border-neutral-900/15 px-3 py-2 text-base focus:border-neutral-500 focus:outline-none focus:ring-2 focus:ring-neutral-900/10"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>

        {login.isError && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {login.error.message}
          </p>
        )}

        <button
          type="submit"
          disabled={login.isPending}
          className="h-11 w-full rounded-lg bg-neutral-900 px-4 font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] transition-colors duration-150 ease-out hover:bg-neutral-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 active:scale-[0.98] disabled:opacity-60"
        >
          Giriş yap
        </button>
      </form>
    </main>
  )
}
