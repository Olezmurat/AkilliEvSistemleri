import { beforeAll, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import HistoryPage from './HistoryPage'
import { jsonResponse, mockApi, renderWithProviders } from '../test/render'
import type { EnergySummary } from '../features/history/useEnergySummary'
import {
  light,
  lock,
  outdoor,
  rooms,
  salonHumidity,
  salonMotion,
  salonTemp,
  totalPower,
} from '../test/fixtures'
import type { EventDto, EventPage } from '../api/types'

const SIM_TIME = '2026-12-11T12:00:00Z'
const ME = { id: 1, username: 'admin', displayName: 'Ev Sahibi', role: 'OWNER' }

function readingsUrl(id: number, from: string) {
  return `GET /sensors/${id}/readings?from=${encodeURIComponent(from)}&to=${encodeURIComponent(SIM_TIME)}`
}

const event = (id: number, over: Partial<EventDto> = {}): EventDto => ({
  id,
  deviceId: light.id,
  deviceName: light.name,
  roomName: 'Salon',
  actorType: 'USER',
  actorId: 1,
  actorName: 'Ev Sahibi',
  action: 'SET_POWER',
  payload: true,
  createdAt: '2026-12-11T11:00:00Z',
  ...over,
})

function setup(
  readings: unknown[] = [],
  energy: EnergySummary = { period: 'day', totalKwh: 0, buckets: [] },
  events: Record<string, EventPage> = { 'limit=50': { items: [], nextBefore: null } },
) {
  const requested: string[] = []
  const handler = (url: string) => () => {
    requested.push(url)
    return jsonResponse(200, readings)
  }
  const routes = {
    'GET /auth/me': () => jsonResponse(200, ME),
    'GET /sensors': () => jsonResponse(200, [salonTemp, salonHumidity, salonMotion, outdoor, totalPower]),
    'GET /simulation': () =>
      jsonResponse(200, { simTime: SIM_TIME, speed: 1, paused: false, outdoorProfile: 'BAHAR' }),
    'GET /energy/summary?period=day': () => jsonResponse(200, energy),
    'GET /energy/summary?period=week': () => jsonResponse(200, { ...energy, period: 'week' }),
    'GET /rooms': () => jsonResponse(200, rooms(light, lock)),
  } as Record<string, () => Response>
  for (const [query, page] of Object.entries(events)) {
    routes[`GET /events?${query}`] = () => {
      requested.push(`events?${query}`)
      return jsonResponse(200, page)
    }
  }
  for (const s of [salonTemp, salonHumidity, outdoor]) {
    routes[readingsUrl(s.id, '2026-12-10T12:00:00.000Z')] = handler(`${s.id}/24h`)
    routes[readingsUrl(s.id, '2026-12-04T12:00:00.000Z')] = handler(`${s.id}/7d`)
    routes[readingsUrl(s.id, '2026-12-11T11:00:00.000Z')] = handler(`${s.id}/1h`)
  }
  mockApi(routes)
  renderWithProviders(<HistoryPage />)
  return requested
}

describe('HistoryPage', () => {
  beforeAll(() => {
    // jsdom'da ResizeObserver yok; Recharts ResponsiveContainer için gerekli.
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    )
  })

  it('loadsReadingsForSelectedSensorAndRange', async () => {
    const requested = setup()
    await screen.findByRole('option', { name: 'Salon Nemi' })
    const sensorSelect = screen.getByLabelText('Sensör')

    // yalnızca sıcaklık ve nem sensörleri seçilebilir
    const options = Array.from((sensorSelect as HTMLSelectElement).options).map((o) => o.text)
    expect(options).toEqual(['Salon Sıcaklığı', 'Salon Nemi', 'Dış Sıcaklık'])
    await waitFor(() => expect(requested.filter((r) => !r.startsWith('events'))).toEqual(['1/24h']))

    await userEvent.selectOptions(sensorSelect, 'Salon Nemi')
    await waitFor(() => expect(requested).toContain('2/24h'))

    await userEvent.click(screen.getByRole('button', { name: '7 gün' }))
    await waitFor(() => expect(requested).toContain('2/7d'))
  })

  it('oneHourRangeQueriesLastHour', async () => {
    const requested = setup()
    await waitFor(() => expect(requested).toContain('1/24h'))

    await userEvent.click(screen.getByRole('button', { name: '1 saat' }))

    await waitFor(() => expect(requested).toContain('1/1h'))
  })

  it('showsEmptyState', async () => {
    setup([])
    expect(await screen.findByText('Henüz ölçüm yok')).toBeInTheDocument()
  })

  it('showsEnergyTotal', async () => {
    setup([], {
      period: 'day',
      totalKwh: 1.0,
      buckets: [{ start: '2026-12-11T09:00:00Z', kwh: 1.0 }],
    })
    expect(await screen.findByText('1,00 kWh')).toBeInTheDocument()
  })

  it('showsEventsAndLoadsMore', async () => {
    const requested = setup(undefined, undefined, {
      'limit=50': { items: [event(9), event(8, { action: 'SET_BRIGHTNESS', payload: 40 })], nextBefore: 8 },
      'before=8&limit=50': { items: [event(3, { action: 'SET_POWER', payload: false })], nextBefore: null },
    })
    const list = await screen.findByRole('list', { name: 'Olay geçmişi' })
    expect(await within(list).findByText('Parlaklık %40')).toBeInTheDocument()
    expect(within(list).getAllByText('Ev Sahibi')).toHaveLength(2)
    await userEvent.click(screen.getByRole('button', { name: 'Daha fazla' }))
    expect(await within(list).findByText('Kapat')).toBeInTheDocument()
    expect(requested).toContain('events?before=8&limit=50')
    expect(screen.queryByRole('button', { name: 'Daha fazla' })).not.toBeInTheDocument()
  })

  it('filtersByDevice', async () => {
    const requested = setup(undefined, undefined, {
      'limit=50': { items: [event(9)], nextBefore: null },
      [`deviceId=${lock.id}&limit=50`]: {
        items: [event(10, { deviceId: lock.id, deviceName: lock.name, action: 'LOCK', payload: null })],
        nextBefore: null,
      },
    })
    const select = await screen.findByLabelText('Cihaz')
    await screen.findByRole('option', { name: lock.name })
    await userEvent.selectOptions(select, String(lock.id))
    expect(await screen.findByText('Kilitle')).toBeInTheDocument()
    expect(requested).toContain(`events?deviceId=${lock.id}&limit=50`)
  })

  it('showsDeletedActorFallback', async () => {
    setup(undefined, undefined, {
      'limit=50': {
        items: [event(5, { actorType: 'AUTOMATION', actorId: 4, actorName: null })],
        nextBefore: null,
      },
    })
    expect(await screen.findByText('Otomasyon: silinmiş')).toBeInTheDocument()
  })

  it('showsEmptyEventState', async () => {
    setup()
    expect(await screen.findByText('Henüz olay yok')).toBeInTheDocument()
  })
})
