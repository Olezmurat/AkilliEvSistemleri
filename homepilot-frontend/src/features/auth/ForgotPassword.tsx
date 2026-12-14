import { useState, type FormEvent } from 'react'
import { useMutation } from '@tanstack/react-query'
import { ArrowLeft, CircleCheck } from 'lucide-react'
import { api } from '../../api/client'
import { RecoverWithCode } from './RecoverWithCode'

/**
 * "Şifremi unuttum": e-posta sunucusu yok; istek ev sahibinin Ayarlar sayfasına düşer, ev sahibi yeni
 * şifreyi belirleyip kişiye söyler. Kullanıcı adı yanlış olsa da aynı yanıt gösterilir.
 */
export function ForgotPassword({
  initialUsername,
  field,
  onBack,
  onRecovered,
}: {
  initialUsername: string
  field: string
  onBack: () => void
  onRecovered: (username: string) => void
}) {
  const [username, setUsername] = useState(initialUsername)
  const [withCode, setWithCode] = useState(false)
  const send = useMutation({
    mutationFn: () => api<void>('/auth/forgot', { method: 'POST', body: JSON.stringify({ username }) }),
  })

  if (withCode) {
    return (
      <RecoverWithCode
        initialUsername={username}
        field={field}
        onBack={() => setWithCode(false)}
        onDone={onRecovered}
      />
    )
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    send.mutate()
  }

  return (
    <form
      onSubmit={submit}
      aria-label="Şifremi unuttum"
      className="space-y-5 rounded-2xl border border-neutral-900/8 bg-white/65 p-6 text-left shadow-[var(--shadow-lift)] backdrop-blur-md"
    >
      <div className="space-y-1.5">
        <h1 className="text-xl font-medium text-neutral-900">Şifreni mi unuttun?</h1>
        <p className="text-sm leading-relaxed text-neutral-600">
          Kullanıcı adını yaz, ev sahibine bir sıfırlama isteği gitsin. Ev sahibi yeni şifreni belirleyip sana
          söyleyecek.
        </p>
      </div>

      {send.isSuccess ? (
        <p
          role="status"
          className="flex gap-2.5 rounded-lg bg-emerald-50 px-3 py-2.5 text-sm text-emerald-800"
        >
          <CircleCheck size={18} strokeWidth={1.75} aria-hidden className="mt-px shrink-0" />
          İsteğin ev sahibine iletildi. Yeni şifreni aldığında onunla giriş yapabilirsin.
        </p>
      ) : (
        <>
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
          {send.isError && (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {send.error.message}
            </p>
          )}
          <button
            type="submit"
            disabled={send.isPending}
            className="h-11 w-full rounded-lg bg-neutral-900 px-4 font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] hover:bg-neutral-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lamp disabled:opacity-60"
          >
            İstek gönder
          </button>
          <p className="text-[13px] leading-snug text-neutral-500">
            Ev sahibiysen şifreni evdeki başka bir ev sahibi sıfırlayabilir. Başka ev sahibi yoksa{' '}
            <button
              type="button"
              onClick={() => setWithCode(true)}
              className="rounded-sm text-lamp-ink underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lamp"
            >
              kurtarma kodunla sıfırla
            </button>
            .
          </p>
        </>
      )}

      <button
        type="button"
        onClick={onBack}
        className="flex items-center gap-1.5 rounded-md text-sm text-neutral-600 hover:text-neutral-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lamp"
      >
        <ArrowLeft size={15} aria-hidden /> Girişe dön
      </button>
    </form>
  )
}
