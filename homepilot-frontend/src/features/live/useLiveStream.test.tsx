import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook, screen } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { useLiveStream } from './useLiveStream'
import { ROOMS_KEY } from '../devices/useRooms'
import { SENSORS_KEY } from '../sensors/useSensors'
import { SIMULATION_KEY } from '../sensors/useSimulation'
import { AUTOMATIONS_KEY } from '../automations/useAutomations'
import { EVENTS_KEY } from '../events/useEvents'
import { jsonResponse } from '../../test/render'
import type { InfiniteData } from '@tanstack/react-query'
import type { EventDto, EventPage } from '../../api/types'
import { createQueryClient } from '../../queryClient'
import { ToastProvider } from '../../components/Toaster'
import { light, rooms, salonTemp } from '../../test/fixtures'
import type { Room, Sensor, SimulationStatus } from '../../api/types'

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
  client.setQueryData(
    ROOMS_KEY,
    rooms(light).map((r) => ({ ...r, sensors: [salonTemp] })),
  )
  client.setQueryData(SENSORS_KEY, [salonTemp])
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
      <ToastProvider>{children}</ToastProvider>
    </QueryClientProvider>
  )
  const hook = renderHook(() => useLiveStream(), { wrapper })
  const version = () => client.getQueryData<Room[]>(ROOMS_KEY)![0].devices[0].version
  return { client, hook, version, es: FakeEventSource.instances.at(-1)! }
}

describe('useLiveStream', () => {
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

  it('appliesSensorUpdates', () => {
    const { es, client } = setup()
    act(() => es.open())

    const newer = { ...salonTemp, value: 23.4, updatedAt: '2026-12-11T10:00:05Z' }
    act(() => es.emit('sensor.updated', newer))
    expect(client.getQueryData<Sensor[]>(SENSORS_KEY)![0].value).toBe(23.4)
    expect(client.getQueryData<Room[]>(ROOMS_KEY)![0].sensors[0].value).toBe(23.4)

    // geç gelen eski değer yenisinin üzerine yazılmaz
    act(() => es.emit('sensor.updated', { ...salonTemp, value: 20, updatedAt: '2026-12-11T09:59:00Z' }))
    expect(client.getQueryData<Sensor[]>(SENSORS_KEY)![0].value).toBe(23.4)

    const status: SimulationStatus = {
      simTime: '2026-12-11T10:00:05Z',
      speed: 60,
      paused: false,
      outdoorProfile: 'BAHAR',
    }
    act(() => es.emit('simulation.updated', status))
    expect(client.getQueryData(SIMULATION_KEY)).toEqual(status)
  })

  it('demoEventRefreshesReadings', () => {
    const { es, client } = setup()
    const demo = { active: true, step: 4, running: false, steps: [] }
    client.setQueryData(['readings', 1, '1h'], [])
    act(() => es.emit('demo.updated', demo))
    expect(client.getQueryData(['demo'])).toEqual(demo)
    expect(client.getQueryState(['readings', 1, '1h'])?.isInvalidated).toBe(true)
  })

  it('refetchesAllOnReopen', () => {
    const { es, client } = setup()
    const invalidate = vi.spyOn(client, 'invalidateQueries')
    act(() => es.open())
    act(() => es.open())
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ROOMS_KEY })
    expect(invalidate).toHaveBeenCalledWith({ queryKey: SENSORS_KEY })
    expect(invalidate).toHaveBeenCalledWith({ queryKey: SIMULATION_KEY })
  })

  it('showsAutomationFiredToast', () => {
    const { es } = setup()
    act(() => es.open())

    act(() =>
      es.emit('automation.fired', {
        ruleId: 3,
        ruleName: 'Kapı açıldı',
        firedAt: '2026-12-11T10:00:00Z',
        message: 'Giriş kapısı açıldı',
        level: 'WARNING',
      }),
    )
    expect(screen.getByRole('alert')).toHaveTextContent('Giriş kapısı açıldı')

    act(() =>
      es.emit('automation.fired', {
        ruleId: 4,
        ruleName: 'Koridor',
        firedAt: '2026-12-11T10:00:00Z',
        message: null,
        level: null,
      }),
    )
    expect(screen.getByRole('status')).toHaveTextContent('‘Koridor’ otomasyonu çalıştı')
  })

  it('firedRuleRefreshesAutomations', () => {
    const { es, client } = setup()
    act(() => es.open())
    const invalidate = vi.spyOn(client, 'invalidateQueries')
    act(() =>
      es.emit('automation.fired', {
        ruleId: 1,
        ruleName: 'x',
        firedAt: '2026-12-11T10:00:00Z',
        message: null,
        level: null,
      }),
    )
    expect(invalidate).toHaveBeenCalledWith({ queryKey: AUTOMATIONS_KEY })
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

  it('refreshesOnlyNewestEventPageOnDeviceUpdate', async () => {
    const ev = (id: number): EventDto => ({
      id,
      deviceId: light.id,
      deviceName: light.name,
      roomName: 'Salon',
      actorType: 'USER',
      actorId: 1,
      actorName: 'Ev Sahibi',
      action: 'SET_POWER',
      payload: true,
      createdAt: '2026-12-11T10:00:00Z',
    })
    const { es, client } = setup()
    const key = [...EVENTS_KEY, 'all']
    client.setQueryData<InfiniteData<EventPage, number | undefined>>(key, {
      pages: [
        { items: [ev(20), ev(19)], nextBefore: 19 },
        { items: [ev(18), ev(17)], nextBefore: null },
      ],
      pageParams: [undefined, 19],
    })
    const requested: string[] = []
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      requested.push(String(input))
      return jsonResponse(200, { items: [ev(21), ev(20)], nextBefore: 20 })
    })
    act(() => es.open())
    act(() => es.emit('device.updated', { ...light, version: 9 }))

    await vi.waitFor(() =>
      expect(client.getQueryData<InfiniteData<EventPage>>(key)!.pages[0].items.map((e) => e.id)).toEqual([
        21, 20, 19,
      ]),
    )
    expect(requested).toEqual(['/api/v1/events?limit=50'])
    const data = client.getQueryData<InfiniteData<EventPage>>(key)!
    expect(data.pages[1].items.map((e) => e.id)).toEqual([18, 17])
    expect(data.pages[0].nextBefore).toBe(19)
  })
})
