import { useState } from 'react'
import { Bell } from 'lucide-react'
import { Popover } from '../../components/Popover'
import { Segmented } from '../../components/Segmented'
import { ApiError, UnauthorizedError } from '../../api/client'
import type { PushLevel } from '../../api/types'
import { usePush } from './usePush'

const LEVELS: { value: PushLevel; label: string }[] = [
  { value: 'WARNING', label: 'Yalnızca uyarılar' },
  { value: 'ALL', label: 'Tüm bildirimler' },
]

const MESSAGES = {
  unsupported: 'Bu tarayıcı bildirimleri desteklemiyor',
  'ios-needs-install': "iPhone'da bildirim için önce Paylaş → Ana Ekrana Ekle",
  'server-disabled': 'Bildirimler sunucuda ayarlanmamış',
  denied: 'Bildirim izni kapalı. Tarayıcı ayarlarından bu site için bildirimlere izin verin',
} as const

const DISMISSED = "İzin verilmedi. Yeniden denemek için Bildirimleri aç'a basıp izin verin"

/** Başlıktaki zil: bu cihazda bildirimleri açar, seviyesini seçer, kapatır. */
export function NotificationMenu() {
  return (
    <Popover label="Bildirimler" icon={<Bell size={18} strokeWidth={1.5} aria-hidden />}>
      <NotificationPanel />
    </Popover>
  )
}

function NotificationPanel() {
  const { status, level, enable, setLevel, disable } = usePush()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const run = async (action: () => Promise<void>) => {
    setBusy(true)
    setError(null)
    try {
      await action()
    } catch (e) {
      // Sunucunun mesajı Türkçedir; tarayıcının push hataları (DOMException) İngilizce gelir.
      setError(
        e instanceof ApiError || e instanceof UnauthorizedError
          ? e.message
          : 'Bildirimler bu tarayıcıda açılamadı',
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <h2 className="font-medium text-neutral-900">Bildirimler</h2>
        {status === 'on' && <span className="lamp-dot" aria-hidden />}
      </div>

      {status === 'loading' && <p className="text-neutral-500">Yükleniyor</p>}

      {status in MESSAGES && <p className="text-neutral-500">{MESSAGES[status as keyof typeof MESSAGES]}</p>}

      {status === 'off' && (
        <>
          <p className="text-neutral-500">Kuralların bildirimleri uygulama kapalıyken de bu cihaza gelir</p>
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              run(async () => {
                if ((await enable('WARNING')) === 'dismissed') setError(DISMISSED)
              })
            }
            className="self-start rounded-lg bg-neutral-900 px-3 py-1.5 font-medium text-white transition-colors duration-150 ease-out hover:bg-neutral-800 disabled:opacity-50"
          >
            Bildirimleri aç
          </button>
        </>
      )}

      {status === 'on' && (
        <>
          <p className="text-neutral-500">Bu cihazda bildirimler açık</p>
          <Segmented
            label="Bildirim seviyesi"
            options={LEVELS}
            value={level}
            onChange={(v) => run(() => setLevel(v))}
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => run(disable)}
            className="self-start rounded-lg px-3 py-1.5 text-neutral-500 transition-colors duration-150 ease-out hover:bg-neutral-900/6 hover:text-neutral-900 disabled:opacity-50"
          >
            Kapat
          </button>
        </>
      )}

      {error && (
        <p role="alert" className="text-red-700">
          {error}
        </p>
      )}
    </div>
  )
}
