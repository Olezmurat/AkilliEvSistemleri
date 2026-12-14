import { useState, type FormEvent } from 'react'
import { useMutation } from '@tanstack/react-query'
import { ArrowLeft, CircleCheck } from 'lucide-react'
import { api } from '../../api/client'

/**
 * Ev sahibi kurtarma kodu: evde başka ev sahibi yoksa, Ayarlar'dan önceden alınmış tek seferlik
 * kodlardan biriyle şifre sıfırlanır.
 */
export function RecoverWithCode({
  initialUsername,
  field,
  onBack,
  onDone,
}: {
  initialUsername: string
  field: string
  onBack: () => void
  onDone: (username: string) => void
}) {
  const [username, setUsername] = useState(initialUsername)
  const [code, setCode] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const send = useMutation({
    mutationFn: () =>
      api<void>('/auth/recover', {
        method: 'POST',
        body: JSON.stringify({ username, code, newPassword }),
      }),
  })

  function submit(e: FormEvent) {
    e.preventDefault()
    send.mutate()
  }

  return (
    <form
      onSubmit={submit}
      aria-label="Kurtarma koduyla giriş"
      className="space-y-5 rounded-2xl border border-neutral-900/8 bg-white/65 p-6 text-left shadow-[var(--shadow-lift)] backdrop-blur-md"
    >
      <div className="space-y-1.5">
        <h1 className="text-xl font-medium text-neutral-900">Kurtarma koduyla sıfırla</h1>
        <p className="text-sm leading-relaxed text-neutral-600">
          Ev sahibi hesabını açarken Ayarlar'dan aldığın 8 koddan birini yaz. Her kod yalnızca bir kez
          çalışır.
        </p>
      </div>

      {send.isSuccess ? (
        <>
          <p
            role="status"
            className="flex gap-2.5 rounded-lg bg-emerald-50 px-3 py-2.5 text-sm text-emerald-800"
          >
            <CircleCheck size={18} strokeWidth={1.75} aria-hidden className="mt-px shrink-0" />
            Şifren değişti. Yeni şifrenle giriş yapabilirsin; kullandığın kodu listenden sil.
          </p>
          <button
            type="button"
            onClick={() => onDone(username)}
            className="h-11 w-full rounded-lg bg-neutral-900 px-4 font-medium text-white hover:bg-neutral-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lamp"
          >
            Girişe git
          </button>
        </>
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
          <label className="block text-sm text-neutral-600">
            Kurtarma kodu
            <input
              className={`${field} font-mono uppercase tracking-wider`}
              autoComplete="one-time-code"
              placeholder="ABCD-2345"
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
          </label>
          <label className="block text-sm text-neutral-600">
            Yeni şifre
            <input
              type="password"
              className={field}
              autoComplete="new-password"
              minLength={6}
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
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
            Şifremi sıfırla
          </button>
          <p className="text-[13px] leading-snug text-neutral-500">
            Kodun da yoksa: sunucuya erişimi olan kişi uygulamayı fiziksel sıfırlama ile başlatabilir (kurulum
            belgesi).
          </p>
        </>
      )}

      <button
        type="button"
        onClick={onBack}
        className="flex items-center gap-1.5 rounded-md text-sm text-neutral-600 hover:text-neutral-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lamp"
      >
        <ArrowLeft size={15} aria-hidden /> Geri
      </button>
    </form>
  )
}
