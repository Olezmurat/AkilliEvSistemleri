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
