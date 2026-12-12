import { lazy, Suspense, useState, type FormEvent } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Navigate, useNavigate } from 'react-router'
import { House } from 'lucide-react'
import { FlickeringGrid } from '@/components/ui/flickering-grid'
import { api } from '../../api/client'
import type { Me } from '../../api/types'
import { ME_KEY, useMe } from './useMe'

// GSAP SplitText ağır: yalnızca giriş sayfasının geniş ekran panelinde gerekir, ayrı indirilir.
const SplitText = lazy(() => import('@/components/SplitText'))

const SLOGAN = 'Evin, bir dokunuş uzağında.'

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

  const reduceMotion =
    typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

  // Düzen 21st "Split Login" (hirael login-03) bileşeninden: solda marka paneli, sağda form; dar ekranda tek sütun.
  return (
    <main className="min-h-svh bg-neutral-50 lg:grid lg:grid-cols-2">
      <aside className="relative hidden overflow-hidden bg-[#121318] p-10 text-white lg:flex lg:flex-col">
        {/* Magic UI titreşen ızgara: gece camlarında yanıp sönen lamba ışıkları */}
        <FlickeringGrid
          className="absolute inset-0 [mask-image:radial-gradient(70%_60%_at_30%_40%,black,transparent)]"
          squareSize={4}
          gridGap={7}
          color="#f59e0b"
          maxOpacity={0.55}
          flickerChance={reduceMotion ? 0 : 0.12}
        />
        <span className="rise relative z-10 flex items-center gap-2">
          <House size={20} strokeWidth={1.5} aria-hidden />
          <span className="text-base font-medium">HomePilot</span>
        </span>
        <div className="relative z-10 mt-auto max-w-md space-y-4">
          {/* React Bits SplitText: harfler sırayla yükselir */}
          <Suspense fallback={<p className="text-4xl leading-tight font-medium tracking-tight">{SLOGAN}</p>}>
            <SplitText
              text={SLOGAN}
              tag="p"
              className="text-4xl leading-tight font-medium tracking-tight"
              textAlign="left"
              splitType="words, chars"
              effect="rise"
              trigger="load"
              delay={28}
              duration={0.7}
            />
          </Suspense>
          <p className="rise text-[15px] leading-relaxed text-white/60" style={{ animationDelay: '500ms' }}>
            Cihazlar, sensörler ve otomasyonlar canlı olarak tek ekranda. Bir kural yaz, gerisini ev
            halletsin.
          </p>
        </div>
      </aside>
      <div className="flex min-h-svh items-center justify-center px-6 lg:min-h-0">
        <form onSubmit={submit} className="rise relative z-10 w-full max-w-sm space-y-5">
          <div className="space-y-1 pb-2">
            <span className="flex items-center gap-2 text-neutral-900 lg:hidden">
              <House size={18} strokeWidth={1.5} aria-hidden />
              <span className="text-base font-medium">HomePilot</span>
            </span>
            <h1 className="pt-4 text-2xl font-medium text-neutral-900 lg:pt-0 lg:text-3xl">
              Evine giriş yap
            </h1>
            <p className="text-sm text-neutral-500">Işıkları, iklimi ve kapıyı tek yerden yönet.</p>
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
      </div>
    </main>
  )
}
