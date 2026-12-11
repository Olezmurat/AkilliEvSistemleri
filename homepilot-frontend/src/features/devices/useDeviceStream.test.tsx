import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { useDeviceStream } from './useDeviceStream'
import { ROOMS_KEY } from './useRooms'
import { createQueryClient } from '../../queryClient'
import { light, rooms } from '../../test/fixtures'
import type { Room } from '../../api/types'

class FakeEventSource {
  static instances: FakeEventSource[] = []
  static readonly CONNECTING = 0
  static readonly OPEN = 1
  static readonly CLOSED = 2
  readyState = FakeEventSource.CONNECTING
  onopen: (() => void) | null = null
  onerror: (() => void) | null = null
  listeners: Record<string, ((e: MessageEvent) => void)[]> = {}
  closed = false
  readonly url: string

  constructor(url: string) {
    this.url = url
    FakeEventSource.instances.push(this)
  }
  addEventListener(type: string, fn: (e: MessageEvent) => void) {
    ;(this.listeners[type] ??= []).push(fn)
  }
  close() {
    this.closed = true
    this.readyState = FakeEventSource.CLOSED
  }
  open() {
    this.readyState = FakeEventSource.OPEN
    this.onopen?.()
  }
  emit(type: string, data: unknown) {
    this.listeners[type]?.forEach((fn) => fn(new MessageEvent(type, { data: JSON.stringify(data) })))
  }
}

function setup() {
  const client = createQueryClient()
  client.setQueryData(ROOMS_KEY, rooms(light))
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  const hook = renderHook(() => useDeviceStream(), { wrapper })
  const version = () => client.getQueryData<Room[]>(ROOMS_KEY)![0].devices[0].version
  return { client, hook, version, es: FakeEventSource.instances.at(-1)! }
}

describe('useDeviceStream', () => {
  beforeEach(() => {
    FakeEventSource.instances = []
    vi.stubGlobal('EventSource', FakeEventSource)
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it('connectsToStreamAndClosesOnUnmount', () => {
    const { es, hook } = setup()
    expect(es.url).toBe('/api/v1/stream')
    hook.unmount()
    expect(es.closed).toBe(true)
  })

  it('appliesNewerVersionOnly', () => {
    const { es, version, client } = setup()
    act(() => es.open())

    act(() => es.emit('device.updated', { ...light, state: { on: true, brightness: 80 }, version: 5 }))
    expect(version()).toBe(5)

    act(() => es.emit('device.updated', { ...light, state: { on: false, brightness: 10 }, version: 4 }))
    expect(version()).toBe(5)
    expect(client.getQueryData<Room[]>(ROOMS_KEY)![0].devices[0].state).toEqual({ on: true, brightness: 80 })
  })

  it('refetchesDevicesOnStreamReopen', () => {
    const { es, client } = setup()
    const invalidate = vi.spyOn(client, 'invalidateQueries')

    act(() => es.open())
    expect(invalidate).not.toHaveBeenCalled() // ilk bağlantı: veri zaten taze

    act(() => es.open()) // tarayıcı kopan bağlantıyı yeniden kurdu
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ROOMS_KEY })
  })

  it('reconnectsAndChecksSessionWhenStreamIsClosed', () => {
    vi.useFakeTimers()
    const { es, client } = setup()
    const invalidate = vi.spyOn(client, 'invalidateQueries')

    act(() => {
      es.readyState = FakeEventSource.CLOSED // ör. 401: tarayıcı kendisi yeniden denemez
      es.onerror?.()
    })
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['me'] })

    act(() => vi.advanceTimersByTime(5000))
    expect(FakeEventSource.instances).toHaveLength(2)
  })
})
