import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Copy, ShieldAlert, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { api } from '../../api/client'
import type { User } from '../../api/types'
import { useToast } from '../../components/toast'

const CODES_KEY = ['recovery-codes'] as const

/**
 * Ev sahibi hesabının kurtarılabilirliği: evde tek ev sahibi varsa uyarı, kurtarma kodları
 * (tek seferlik, yalnızca üretildiği anda gösterilir).
 */
export function AccountSafety({ users }: { users: User[] }) {
  const queryClient = useQueryClient()
  const toast = useToast()
  const [codes, setCodes] = useState<string[] | null>(null)
  const status = useQuery({
    queryKey: CODES_KEY,
    queryFn: () => api<{ remaining: number }>('/me/recovery-codes'),
  })
  const generate = useMutation({
    mutationFn: () => api<{ codes: string[] }>('/me/recovery-codes', { method: 'POST' }),
    onSuccess: (res) => {
      setCodes(res.codes)
      void queryClient.invalidateQueries({ queryKey: CODES_KEY })
    },
    onError: (e) => toast({ message: e.message, level: 'WARNING' }),
  })

  const owners = users.filter((u) => u.role === 'OWNER' && u.enabled).length
  const remaining = status.data?.remaining ?? 0

  async function copy() {
    if (!codes) return
    try {
      await navigator.clipboard.writeText(codes.join('\n'))
      toast({ message: 'Kodlar kopyalandı', level: 'INFO' })
    } catch {
      toast({ message: 'Kopyalanamadı; kodları elle yaz', level: 'WARNING' })
    }
  }

  return (
    <section aria-labelledby="safety-title" className="space-y-3">
      <h2 id="safety-title" className="text-base font-medium text-neutral-900">
        Hesap güvenliği
      </h2>

      {owners === 1 && (
        <p
          role="note"
          className="flex gap-2.5 rounded-xl border border-lamp/30 bg-lamp/8 px-4 py-3 text-sm text-neutral-700"
        >
          <ShieldAlert size={18} aria-hidden className="mt-px shrink-0 text-lamp-ink" />
          <span>
            Evde tek ev sahibi var. Şifreni unutursan sıfırlayacak kimse kalmaz: bir aile üyesini daha ev
            sahibi yap ya da aşağıdan kurtarma kodu al.
          </span>
        </p>
      )}

      <div className="space-y-4 rounded-xl border border-neutral-900/8 bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 max-w-xl space-y-1">
            <h3 className="flex items-center gap-2 text-sm font-medium text-neutral-900">
              <ShieldCheck size={16} aria-hidden className="text-emerald-600" />
              Kurtarma kodları
            </h3>
            <p className="text-[13px] leading-relaxed text-neutral-600">
              Şifreni unutursan giriş ekranında "Şifremi unuttum → kurtarma kodunla sıfırla" ile bu kodlardan
              birini kullanırsın. Her kod bir kez çalışır.{' '}
              {status.isSuccess &&
                (remaining > 0 ? (
                  <span className="text-neutral-900">Kullanılmamış kod: {remaining}</span>
                ) : (
                  <span className="text-neutral-900">Henüz kodun yok.</span>
                ))}
            </p>
          </div>
          <button
            type="button"
            disabled={generate.isPending}
            onClick={() => generate.mutate()}
            className="h-9 shrink-0 rounded-lg bg-neutral-900 px-4 text-sm font-medium text-white transition-colors duration-150 ease-out hover:bg-neutral-800 disabled:opacity-60"
          >
            {remaining > 0 ? 'Yeni kodlar üret' : 'Kod üret'}
          </button>
        </div>

        {codes && (
          <div className="space-y-3 rounded-lg border border-neutral-900/8 bg-neutral-50 p-4">
            <p className="text-[13px] text-neutral-600">
              Bu kodlar bir daha gösterilmez. Yazdır ya da güvenli bir yere kaydet; eski kodlar artık
              geçersiz.
            </p>
            <ul aria-label="Kurtarma kodları" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {codes.map((c) => (
                <li
                  key={c}
                  className="rounded-md border border-neutral-900/8 bg-white px-3 py-2 text-center font-mono text-sm tracking-wider text-neutral-900"
                >
                  {c}
                </li>
              ))}
            </ul>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={copy}
                className="flex h-9 items-center gap-2 rounded-lg px-3 text-sm text-neutral-700 hover:bg-neutral-100"
              >
                <Copy size={15} aria-hidden /> Kopyala
              </button>
              <button
                type="button"
                onClick={() => setCodes(null)}
                className="h-9 rounded-lg px-3 text-sm text-neutral-700 hover:bg-neutral-100"
              >
                Kaydettim, gizle
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
