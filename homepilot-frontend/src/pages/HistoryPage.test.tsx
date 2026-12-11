import { beforeAll, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import HistoryPage from './HistoryPage'
import { jsonResponse, mockApi, renderWithProviders } from '../test/render'
import type { EnergySummary } from '../features/history/useEnergySummary'
import { outdoor, salonHumidity, salonMotion, salonTemp, totalPower } from '../test/fixtures'

const SIM_TIME = '2026-12-11T12:00:00Z'
const ME = { id: 1, username: 'admin', displayName: 'Ev Sahibi', role: 'OWNER' }

function readingsUrl(id: number, from: string) {
  return `GET /sensors/${id}/readings?from=${encodeURIComponent(from)}&to=${encodeURIComponent(SIM_TIME)}`
}

function setup(
  readings: unknown[] = [],
  energy: EnergySummary = { period: 'day', totalKwh: 0, buckets: [] },
) {
  const requested: string[] = []
  const handler = (url: string) => () => {
    requested.push(url)
    return jsonResponse(200, readings)
  }
  const routes = {
    'GET /auth/me': () => jsonResponse(200, ME),
    'GET /sensors': () => jsonResponse(200, [salonTemp, salonHumidity, salonMotion, outdoor, totalPower]),
    'GET /simulation': () => jsonResponse(200, { simTime: SIM_TIME, speed: 1, paused: false }),
    'GET /energy/summary?period=day': () => jsonResponse(200, energy),
    'GET /energy/summary?period=week': () => jsonResponse(200, { ...energy, period: 'week' }),
  } as Record<string, () => Response>
  for (const s of [salonTemp, salonHumidity, outdoor]) {
    routes[readingsUrl(s.id, '2026-12-10T12:00:00.000Z')] = handler(`${s.id}/24h`)
    routes[readingsUrl(s.id, '2026-12-04T12:00:00.000Z')] = handler(`${s.id}/7d`)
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
    await waitFor(() => expect(requested).toEqual(['1/24h']))

    await userEvent.selectOptions(sensorSelect, 'Salon Nemi')
    await waitFor(() => expect(requested).toContain('2/24h'))

    await userEvent.click(screen.getByRole('button', { name: '7 gün' }))
    await waitFor(() => expect(requested).toContain('2/7d'))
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
})
