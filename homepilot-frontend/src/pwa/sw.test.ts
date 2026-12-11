import { describe, expect, it, vi } from 'vitest'
import SOURCE from '../../public/sw.js?raw'

type Handler = (event: unknown) => void

function loadWorker(
  opts: { windows?: { url: string; focus: () => void }[]; cacheMiss?: boolean; cacheFails?: boolean } = {},
) {
  const handlers: Record<string, Handler> = {}
  const showNotification = vi.fn(() => Promise.resolve())
  const openWindow = vi.fn(() => Promise.resolve(null))
  const cacheMatch = vi.fn((url: string) => Promise.resolve(opts.cacheMiss ? undefined : `önbellek:${url}`))
  const addAll = vi.fn(() => (opts.cacheFails ? Promise.reject(new TypeError('ağ yok')) : Promise.resolve()))
  const fetchMock = vi.fn(() => Promise.reject(new TypeError('ağ yok')))
  const self = {
    addEventListener: (type: string, h: Handler) => (handlers[type] = h),
    registration: { showNotification },
    clients: {
      matchAll: vi.fn(() => Promise.resolve(opts.windows ?? [])),
      openWindow,
      claim: vi.fn(() => Promise.resolve()),
    },
    location: { origin: 'https://ev.example.com' },
    skipWaiting: vi.fn(() => Promise.resolve()),
  }
  const caches = {
    open: vi.fn(() => Promise.resolve({ addAll, add: addAll })),
    keys: vi.fn(() => Promise.resolve([])),
    delete: vi.fn(() => Promise.resolve(true)),
    match: cacheMatch,
  }
  // Service worker kendi küresel kapsamında çalışır; burada yalnızca kullandığı adlar verilir.
  new Function('self', 'caches', 'fetch', 'URL', 'console', SOURCE)(self, caches, fetchMock, URL, console)
  return { handlers, showNotification, openWindow, cacheMatch, fetchMock, addAll, skipWaiting: self.skipWaiting }
}

function pushEvent(data: string | null) {
  let waited: Promise<unknown> = Promise.resolve()
  return {
    event: {
      data: data === null ? null : { json: () => JSON.parse(data), text: () => data },
      waitUntil: (p: Promise<unknown>) => (waited = p),
    },
    done: () => waited,
  }
}

const payload = (level: string, actionIndex: number) =>
  JSON.stringify({ title: 'Salon sıcak', body: 'Klima açıldı', level, ruleId: 7, actionIndex })

describe('service worker', () => {
  it('showsWarningWithRenotify', async () => {
    const w = loadWorker()
    const e = pushEvent(payload('WARNING', 0))
    w.handlers.push(e.event)
    await e.done()
    expect(w.showNotification).toHaveBeenCalledWith(
      'Salon sıcak',
      expect.objectContaining({
        body: 'Klima açıldı',
        tag: 'rule-7-0',
        renotify: true,
        icon: '/icons/icon-192.png',
        badge: '/icons/icon-192.png',
        data: { url: '/' },
      }),
    )
  })

  it('infoReplacesSilently', async () => {
    const w = loadWorker()
    const e = pushEvent(payload('INFO', 1))
    w.handlers.push(e.event)
    await e.done()
    expect(w.showNotification).toHaveBeenCalledWith(
      'Salon sıcak',
      expect.objectContaining({ tag: 'rule-7-1', renotify: false }),
    )
  })

  it('malformedPayloadFallsBack', async () => {
    const w = loadWorker()
    for (const data of ['bozuk{', null]) {
      const e = pushEvent(data)
      w.handlers.push(e.event)
      await e.done()
    }
    expect(w.showNotification).toHaveBeenCalledTimes(2)
    for (const call of w.showNotification.mock.calls as unknown as [
      string,
      { body: string; renotify: boolean },
    ][]) {
      expect(call[0]).toBe('HomePilot')
      expect(call[1].body).toBe('')
      expect(call[1].renotify).toBe(false)
    }
  })

  it('clickFocusesOpenWindowOrOpensRoot', async () => {
    const focus = vi.fn()
    const other = vi.fn()
    const w = loadWorker({
      windows: [
        { url: 'https://baska.example.com/', focus: other },
        { url: 'https://ev.example.com/grafikler', focus },
      ],
    })
    let waited: Promise<unknown> = Promise.resolve()
    const close = vi.fn()
    w.handlers.notificationclick({
      notification: { close },
      waitUntil: (p: Promise<unknown>) => (waited = p),
    })
    await waited
    expect(close).toHaveBeenCalled()
    expect(focus).toHaveBeenCalled()
    expect(other).not.toHaveBeenCalled()
    expect(w.openWindow).not.toHaveBeenCalled()

    const empty = loadWorker()
    empty.handlers.notificationclick({
      notification: { close },
      waitUntil: (p: Promise<unknown>) => (waited = p),
    })
    await waited
    expect(empty.openWindow).toHaveBeenCalledWith('/')
  })

  it('installPrecachesOfflinePageAndIcon', async () => {
    const w = loadWorker()
    let waited: Promise<unknown> = Promise.resolve()
    w.handlers.install({ waitUntil: (p: Promise<unknown>) => (waited = p) })
    await waited
    expect(w.addAll).toHaveBeenCalledWith(['/offline.html', '/favicon.svg'])
  })

  it('installSurvivesCacheFailure', async () => {
    const w = loadWorker({ cacheFails: true })
    let waited: Promise<unknown> = Promise.resolve()
    w.handlers.install({ waitUntil: (p: Promise<unknown>) => (waited = p) })
    await expect(waited).resolves.not.toThrow()
    expect(w.skipWaiting).toHaveBeenCalled()
  })

  it('offlineIconServedFromCache', async () => {
    const w = loadWorker()
    let responded: Promise<unknown> | undefined
    w.handlers.fetch({
      request: { mode: 'no-cors', method: 'GET', url: 'https://ev.example.com/favicon.svg' },
      respondWith: (p: Promise<unknown>) => (responded = p),
    })
    await expect(responded).resolves.toBe('önbellek:/favicon.svg')
  })

  it('missingOfflinePageStillResponds', async () => {
    const w = loadWorker({ cacheMiss: true })
    let responded: Promise<unknown> | undefined
    w.handlers.fetch({
      request: { mode: 'navigate', url: 'https://ev.example.com/' },
      respondWith: (p: Promise<unknown>) => (responded = p),
    })
    const res = (await responded) as Response
    expect(res.status).toBe(503)
    expect(await res.text()).toBe('Bağlantı yok')
  })

  it('offlineNavigationServesOfflinePage', async () => {
    const w = loadWorker()
    let responded: Promise<unknown> | undefined
    w.handlers.fetch({
      request: { mode: 'navigate', url: 'https://ev.example.com/' },
      respondWith: (p: Promise<unknown>) => (responded = p),
    })
    await expect(responded).resolves.toBe('önbellek:/offline.html')

    const respondWith = vi.fn()
    w.handlers.fetch({ request: { mode: 'cors', url: 'https://ev.example.com/api/v1/devices' }, respondWith })
    expect(respondWith).not.toHaveBeenCalled()
  })
})
