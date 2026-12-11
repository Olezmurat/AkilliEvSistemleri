// HomePilot service worker: push bildirimleri ve "Bağlantı yok" sayfası.
// Çevrimdışı önbellek yok; yalnızca offline.html saklanır, API istekleri dokunulmadan geçer.
const OFFLINE_CACHE = 'homepilot-offline-v1'
const OFFLINE_URL = '/offline.html'
const ICON = '/icons/icon-192.png'
// Bağlantı yok sayfası ve içindeki marka işareti
const PRECACHE = [OFFLINE_URL, '/favicon.svg']

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(OFFLINE_CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      // Önbelleğe alınamasa da service worker kurulur; push bildirimleri buna bağlı değil.
      .catch(() => {})
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== OFFLINE_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

function readPayload(data) {
  if (!data) return null
  try {
    const p = data.json()
    return p && typeof p === 'object' ? p : null
  } catch {
    return null
  }
}

self.addEventListener('push', (event) => {
  const p = readPayload(event.data)
  const valid = p && typeof p.title === 'string' && p.title.length > 0
  const title = valid ? p.title : 'HomePilot'
  const body = valid && typeof p.body === 'string' ? p.body : ''
  const tag = valid && p.ruleId != null ? `rule-${p.ruleId}-${p.actionIndex ?? 0}` : undefined
  // Tekrar eden uyarı yeniden ses çıkarır; bilgi bildirimi öncekinin yerine sessizce geçer.
  const renotify = Boolean(valid && tag && p.level === 'WARNING')
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      tag,
      renotify,
      icon: ICON,
      badge: ICON,
      lang: 'tr',
      data: { url: '/' },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      const own = windows.find((w) => {
        try {
          return new URL(w.url).origin === self.location.origin
        } catch {
          return false
        }
      })
      return own ? own.focus() : self.clients.openWindow('/')
    }),
  )
})

function offlineFallback() {
  return new Response('Bağlantı yok', {
    status: 503,
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  })
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(() => caches.match(OFFLINE_URL).then((r) => r ?? offlineFallback())),
    )
    return
  }
  const path = new URL(request.url).pathname
  if (request.method === 'GET' && path !== OFFLINE_URL && PRECACHE.includes(path)) {
    event.respondWith(fetch(request).catch(() => caches.match(path).then((r) => r ?? offlineFallback())))
  }
})
