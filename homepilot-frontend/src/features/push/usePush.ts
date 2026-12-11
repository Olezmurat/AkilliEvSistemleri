import { useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../../api/client'
import type { PushConfig, PushLevel, PushSubscriptionInfo } from '../../api/types'
import { pushSupport } from './pushSupport'

export type PushStatus =
  'loading' | 'unsupported' | 'ios-needs-install' | 'server-disabled' | 'denied' | 'off' | 'on'

const CONFIG_KEY = ['push', 'config'] as const
const SUBSCRIPTIONS_KEY = ['push', 'subscriptions'] as const

/** VAPID açık anahtarı (base64url) → PushManager'ın beklediği bayt dizisi. */
export function decodeBase64Url(value: string): Uint8Array<ArrayBuffer> {
  const b64 = value.replace(/-/g, '+').replace(/_/g, '/')
  const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4)
  return Uint8Array.from(atob(padded), (c) => c.charCodeAt(0))
}

async function browserSubscription(): Promise<PushSubscription | null> {
  const reg = await navigator.serviceWorker.getRegistration()
  return (await reg?.pushManager.getSubscription()) ?? null
}

function saveSubscription(sub: PushSubscription, level: PushLevel) {
  const json = sub.toJSON()
  return api<PushSubscriptionInfo>('/push/subscriptions', {
    method: 'PUT',
    body: JSON.stringify({ endpoint: json.endpoint, keys: json.keys, level }),
  })
}

/** Bu cihazın bildirim aboneliği. Durum tarayıcının aboneliği ile sunucunun kaydından çıkarılır. */
export function usePush() {
  const support = pushSupport()
  const supported = support === 'supported'
  const queryClient = useQueryClient()
  const [endpoint, setEndpoint] = useState<string | null | undefined>(undefined)
  // Açılışta tarayıcıda bulunan abonelik; sunucuda bu hesaba ait değilse başka hesaptan kalmıştır.
  const [foundAtStart, setFoundAtStart] = useState<string | null>(null)
  const [permission, setPermission] = useState<NotificationPermission | null>(
    supported ? Notification.permission : null,
  )

  const config = useQuery({
    queryKey: CONFIG_KEY,
    queryFn: () => api<PushConfig>('/push/config'),
    enabled: supported,
    staleTime: Infinity,
  })
  const subscriptions = useQuery({
    queryKey: SUBSCRIPTIONS_KEY,
    queryFn: () => api<PushSubscriptionInfo[]>('/push/subscriptions'),
    enabled: supported && config.data?.enabled === true,
  })

  useEffect(() => {
    if (!supported) return
    let alive = true
    browserSubscription()
      .then((s) => {
        if (!alive) return
        setFoundAtStart(s?.endpoint ?? null)
        setEndpoint(s?.endpoint ?? null)
      })
      .catch(() => alive && setEndpoint(null))
    return () => {
      alive = false
    }
  }, [supported])

  const mine = subscriptions.data?.find((s) => s.endpoint === endpoint)

  // Oturumu bitmiş başka bir hesabın aboneliği bu cihazda kalmışsa bırakılır: menü "kapalı" derken
  // cihaz bildirim almaya devam etmesin. Sunucudaki eski kayıt ilk gönderimde 410 ile silinir.
  const leftover = subscriptions.data !== undefined && endpoint != null && !mine && endpoint === foundAtStart
  useEffect(() => {
    if (!leftover) return
    browserSubscription()
      .then((s) => s?.unsubscribe())
      .catch(() => {})
      .finally(() => {
        setFoundAtStart(null)
        setEndpoint(null)
      })
  }, [leftover])

  let status: PushStatus
  if (support !== 'supported') status = support
  else if (config.isPending) status = 'loading'
  else if (!config.data?.enabled) status = 'server-disabled'
  else if (permission === 'denied') status = 'denied'
  else if (endpoint === undefined || subscriptions.isPending) status = 'loading'
  else status = mine ? 'on' : 'off'

  const refresh = () => queryClient.invalidateQueries({ queryKey: SUBSCRIPTIONS_KEY })

  /** İzin penceresi karar verilmeden kapatılırsa 'dismissed' döner. */
  const enable = async (level: PushLevel): Promise<'dismissed' | undefined> => {
    setFoundAtStart(null)
    const granted = await Notification.requestPermission()
    setPermission(granted)
    if (granted === 'default') return 'dismissed'
    if (granted !== 'granted' || !config.data?.publicKey) return undefined
    const reg = await navigator.serviceWorker.ready
    const sub =
      (await reg.pushManager.getSubscription()) ??
      (await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: decodeBase64Url(config.data.publicKey),
      }))
    await saveSubscription(sub, level)
    setEndpoint(sub.endpoint)
    await refresh()
    return undefined
  }

  const setLevel = async (level: PushLevel) => {
    const sub = await browserSubscription()
    if (!sub) return
    await saveSubscription(sub, level)
    await refresh()
  }

  const disable = async () => {
    const sub = await browserSubscription()
    if (sub) {
      await api<void>('/push/subscriptions', {
        method: 'DELETE',
        body: JSON.stringify({ endpoint: sub.endpoint }),
      })
      await sub.unsubscribe()
    }
    setEndpoint(null)
    await refresh()
  }

  return { status, level: mine?.level, enable, setLevel, disable }
}

/**
 * Çıkıştan önce bu cihazın aboneliğini siler: paylaşılan cihazda önceki kullanıcının bildirimleri
 * gelmeye devam etmez. Hata yutulur; çıkış hiçbir durumda engellenmez.
 */
export async function unsubscribeThisDevice(): Promise<void> {
  try {
    if (!('serviceWorker' in navigator)) return
    const sub = await browserSubscription()
    if (!sub) return
    try {
      await api<void>('/push/subscriptions', {
        method: 'DELETE',
        body: JSON.stringify({ endpoint: sub.endpoint }),
      })
    } finally {
      // Sunucu silemese de tarayıcı aboneliği bırakır; push servisi adresi geçersiz sayar.
      await sub.unsubscribe()
    }
  } catch {
    // çıkış sürer
  }
}
