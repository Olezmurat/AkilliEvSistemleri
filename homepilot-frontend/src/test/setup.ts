import '@testing-library/jest-dom/vitest'
import { afterEach } from 'vitest'
import { cleanup } from '@testing-library/react'

afterEach(() => {
  cleanup()
  document.cookie.split(';').forEach((c) => {
    document.cookie = c.split('=')[0].trim() + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/'
  })
})

// jsdom'da EventSource yok; akış testleri kendi sahtesini kurar, diğerleri için sessiz bir yer tutucu.
if (!('EventSource' in globalThis)) {
  class SilentEventSource {
    static readonly CONNECTING = 0
    static readonly OPEN = 1
    static readonly CLOSED = 2
    readyState = 0
    onopen = null
    onerror = null
    addEventListener() {}
    close() {}
  }
  Object.defineProperty(globalThis, 'EventSource', {
    value: SilentEventSource,
    writable: true,
    configurable: true,
  })
}

// jsdom'da IntersectionObserver yok; Magic UI (sayaç, BlurFade) "ekranda mı" diye sorar. Test ortamında
// her öğe hemen ekranda sayılır.
if (!('IntersectionObserver' in globalThis)) {
  class VisibleIntersectionObserver {
    readonly root = null
    readonly rootMargin = '0px'
    readonly thresholds = [0]
    private readonly callback: IntersectionObserverCallback
    constructor(callback: IntersectionObserverCallback) {
      this.callback = callback
    }
    observe(target: Element) {
      // Gerçek tarayıcı gibi eşzamansız bildirir
      queueMicrotask(() =>
        this.callback(
          [{ isIntersecting: true, target, intersectionRatio: 1 } as IntersectionObserverEntry],
          this as unknown as IntersectionObserver,
        ),
      )
    }
    unobserve() {}
    disconnect() {}
    takeRecords() {
      return []
    }
  }
  Object.defineProperty(globalThis, 'IntersectionObserver', {
    value: VisibleIntersectionObserver,
    writable: true,
  })
}
