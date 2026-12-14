import { lazy, Suspense, useState, type FormEvent } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Navigate, useNavigate } from 'react-router'
import { BatteryCharging, Box, House, Users, Workflow, type LucideIcon } from 'lucide-react'
import { FlickeringGrid } from '@/components/ui/flickering-grid'
import { api } from '../../api/client'
import type { Me } from '../../api/types'
import { ThemeToggle } from '../theme/ThemeToggle'
import { useTheme } from '../theme/useTheme'
import { ForgotPassword } from './ForgotPassword'
import { LoginHero } from './LoginHero'
import { ME_KEY, useMe } from './useMe'

// GSAP SplitText ağır: yalnızca giriş sayfasında gerekir, ayrı indirilir.
const SplitText = lazy(() => import('@/components/SplitText'))

const SLOGAN = 'Evin, bir dokunuş uzağında.'

const FEATURES: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: Box, title: 'Canlı 3D ev', text: 'Odaları gez, cihaza dokun, aç ya da kapat.' },
  {
    icon: BatteryCharging,
    title: 'Güneş ve batarya',
    text: 'Ne kadar ürettiğini ve bataryanın kaç saat yeteceğini gör.',
  },
  {
    icon: Workflow,
    title: 'Otomasyonlar',
    text: 'Gece kapı açılırsa haber ver gibi kurallar kendiliğinden çalışır.',
  },
  { icon: Users, title: 'Aile hesapları', text: 'Ev sahibi, üye ve yalnızca kendi odasını yöneten çocuk.' },
]

export function LoginPage() {
  const { data: me } = useMe()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [forgot, setForgot] = useState(false)
  const { resolved } = useTheme()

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

  const field =
    'mt-2 block h-11 w-full rounded-lg border border-neutral-900/12 bg-white/80 px-3 py-2 text-base text-neutral-900 transition-[border-color,box-shadow] duration-200 ease-ui focus:border-lamp focus:ring-2 focus:ring-lamp/25 focus:outline-none'

  // Tek panel: marka, slogan ve giriş formu aynı yüzeyde. Zemin temaya uyar (açıkta gün ışığı, koyuda
  // gece); amber ızgara iki temada da gece camlarında yanıp sönen lamba ışıkları.
  return (
    <main className="app-bg relative isolate flex min-h-svh flex-col overflow-hidden px-6 py-6 sm:px-10 sm:py-8">
      {/* Magic UI titreşen ızgara */}
      <FlickeringGrid
        className="absolute inset-0 -z-10 [mask-image:radial-gradient(60%_60%_at_50%_50%,black,transparent)]"
        squareSize={4}
        gridGap={7}
        color="#f59e0b"
        maxOpacity={resolved === 'dark' ? 0.55 : 0.35}
        flickerChance={reduceMotion ? 0 : 0.12}
      />
      <header className="rise flex items-center justify-between">
        <span className="flex items-center gap-2 text-neutral-900">
          <House size={20} strokeWidth={1.5} aria-hidden />
          <span className="text-base font-medium">HomePilot</span>
        </span>
        <ThemeToggle />
      </header>

      {/*
        Afiş düzeni: geniş ekranda solda slogan ve ev görseli, sağda giriş formu ve özellikler; telefonda
        önce slogan ve form, görsel ve özellikler altta (ekran boş kalmaz, form hep önde).
      */}
      <div
        data-testid="login-layout"
        className="mx-auto grid w-full max-w-6xl flex-1 content-center gap-x-14 gap-y-8 py-8 [grid-template-areas:'intro'_'form'_'hero'_'feat'] lg:grid-cols-[1.15fr_1fr] lg:[grid-template-areas:'intro_form'_'hero_form'_'hero_feat']"
      >
        <div className="space-y-4 [grid-area:intro] lg:self-end">
          <span className="rise inline-flex items-center gap-2 rounded-full border border-lamp/30 bg-lamp/10 px-3 py-1 text-[13px] font-medium text-lamp-ink">
            <span className="lamp-dot" aria-hidden />
            Akıllı Ev Sistemleri
          </span>
          {/* React Bits SplitText: harfler sırayla yükselir */}
          <Suspense
            fallback={
              <p className="text-4xl leading-tight font-medium tracking-tight text-neutral-900 sm:text-5xl">
                {SLOGAN}
              </p>
            }
          >
            <SplitText
              text={SLOGAN}
              tag="p"
              className="text-4xl leading-tight font-medium tracking-tight text-neutral-900 sm:text-5xl"
              textAlign="left"
              splitType="words, chars"
              effect="rise"
              trigger="load"
              delay={28}
              duration={0.7}
            />
          </Suspense>
          <p
            className="rise max-w-lg text-[15px] leading-relaxed text-neutral-600"
            style={{ animationDelay: '200ms' }}
          >
            Işıklar, klimalar, kilitler ve sensörler canlı olarak tek ekranda. Bir kural yaz, gerisini ev
            halletsin.
          </p>
        </div>

        <LoginHero className="rise [grid-area:hero] lg:self-start" />

        <div className="[grid-area:form] lg:self-end">
          {forgot ? (
            <ForgotPassword
              initialUsername={username}
              field={field}
              onBack={() => setForgot(false)}
              onRecovered={(name) => {
                setUsername(name)
                setPassword('')
                setForgot(false)
              }}
            />
          ) : (
            <form
              onSubmit={submit}
              className="rise space-y-5 rounded-2xl text-left border border-neutral-900/8 bg-white/65 p-6 shadow-[var(--shadow-lift)] backdrop-blur-md"
              style={{ animationDelay: '300ms' }}
            >
              <h1 className="text-xl font-medium text-neutral-900">Evine giriş yap</h1>

              <label className="block text-sm text-neutral-600">
                Kullanıcı adı
                <input
                  className={field}
                  autoComplete="username"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                />
              </label>

              {/* Bağlantı etiketin dışında: etiket yalnızca şifre alanını adlandırsın */}
              <div className="text-sm text-neutral-600">
                <div className="flex items-baseline justify-between gap-3">
                  <label htmlFor="login-password">Şifre</label>
                  <button
                    type="button"
                    onClick={() => setForgot(true)}
                    className="rounded-md text-[13px] text-lamp-ink hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lamp"
                  >
                    Şifremi unuttum
                  </button>
                </div>
                <input
                  id="login-password"
                  type="password"
                  className={field}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>

              {login.isError && (
                <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
                  {login.error.message}
                </p>
              )}

              <button
                type="submit"
                disabled={login.isPending}
                className="h-11 w-full rounded-lg bg-neutral-900 px-4 font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] hover:bg-neutral-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lamp disabled:opacity-60"
              >
                Giriş yap
              </button>
            </form>
          )}
        </div>

        <ul
          className="grid grid-cols-1 gap-3 [grid-area:feat] sm:grid-cols-2 lg:self-start"
          aria-label="Neler var"
        >
          {FEATURES.map(({ icon: Icon, title, text }, i) => (
            <li
              key={title}
              className="rise flex gap-3 rounded-xl border border-neutral-900/8 bg-white/55 p-3.5 backdrop-blur-sm"
              style={{ animationDelay: `${450 + i * 70}ms` }}
            >
              <Icon size={18} strokeWidth={1.5} aria-hidden className="mt-0.5 shrink-0 text-lamp-ink" />
              <span className="space-y-0.5">
                <span className="block text-sm font-medium text-neutral-900">{title}</span>
                <span className="block text-[13px] leading-snug text-neutral-600">{text}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
      <footer
        className="rise relative mt-8 text-center text-[13px] text-neutral-500"
        style={{ animationDelay: '700ms' }}
      >
        Berk Coşkun Mermer ve Murat Ölez tarafından geliştirildi
      </footer>
    </main>
  )
}
