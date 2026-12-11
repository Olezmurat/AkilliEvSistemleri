import { vi } from 'vitest'

/** Test için tarayıcının push API'lerini (service worker, PushManager, Notification) taklit eder. */
export function installPushEnv(
  opts: {
    permission?: NotificationPermission
    grant?: NotificationPermission
    existing?: boolean
    userAgent?: string
    push?: boolean
  } = {},
) {
  const endpoint = 'https://push.example.com/send/cihaz-1'
  const unsubscribe = vi.fn(() => Promise.resolve(true))
  const makeSub = () => ({
    endpoint,
    unsubscribe,
    toJSON: () => ({ endpoint, keys: { p256dh: 'pk-test', auth: 'au-test' } }),
  })
  let current: ReturnType<typeof makeSub> | null = opts.existing ? makeSub() : null
  const subscribe = vi.fn(() => {
    current = makeSub()
    return Promise.resolve(current)
  })
  unsubscribe.mockImplementation(() => {
    current = null
    return Promise.resolve(true)
  })
  const registration = {
    pushManager: { getSubscription: vi.fn(() => Promise.resolve(current)), subscribe },
  }
  const sw = {
    ready: Promise.resolve(registration),
    getRegistration: vi.fn(() => Promise.resolve(registration)),
    register: vi.fn(() => Promise.resolve(registration)),
  }
  const permission = { value: opts.permission ?? 'default' }
  const requestPermission = vi.fn(() => {
    permission.value = opts.grant ?? 'granted'
    return Promise.resolve(permission.value)
  })
  if (opts.push !== false) {
    Object.defineProperty(navigator, 'serviceWorker', { value: sw, configurable: true })
    vi.stubGlobal('PushManager', function PushManager() {})
    vi.stubGlobal(
      'Notification',
      Object.assign(function Notification() {}, {
        get permission() {
          return permission.value
        },
        requestPermission,
      }),
    )
  }
  if (opts.userAgent) {
    Object.defineProperty(navigator, 'userAgent', { value: opts.userAgent, configurable: true })
  }
  return { endpoint, subscribe, unsubscribe, requestPermission, registration }
}

export function removePushEnv() {
  vi.unstubAllGlobals()
  // jsdom'un kendi tanımlarına dönmek için örnek üzerindeki geçersiz kılmalar silinir.
  delete (navigator as unknown as Record<string, unknown>).serviceWorker
  delete (navigator as unknown as Record<string, unknown>).userAgent
}
