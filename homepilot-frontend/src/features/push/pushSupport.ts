export type PushSupport = 'supported' | 'ios-needs-install' | 'unsupported'

function isIos(): boolean {
  const ua = navigator.userAgent
  // iPadOS kendini masaüstü Safari olarak tanıtır; dokunmatik Mac yoktur.
  return /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)
}

/** Bu tarayıcıda Web Push kullanılabilir mi? iPhone'da yalnızca ana ekrana eklenmiş uygulamada. */
export function pushSupport(): PushSupport {
  if ('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window) {
    return 'supported'
  }
  const standalone = (navigator as Navigator & { standalone?: boolean }).standalone === true
  if (isIos() && !standalone) return 'ios-needs-install'
  return 'unsupported'
}
