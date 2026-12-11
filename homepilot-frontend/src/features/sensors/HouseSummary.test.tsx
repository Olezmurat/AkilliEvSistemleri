import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { HouseSummary } from './HouseSummary'
import { jsonResponse, mockApi, renderWithProviders } from '../../test/render'
import { outdoor, salonTemp, totalPower } from '../../test/fixtures'

describe('HouseSummary', () => {
  it('showsOutdoorPowerAndSpeedBadge', async () => {
    mockApi({
      'GET /sensors': () => jsonResponse(200, [salonTemp, outdoor, totalPower]),
      'GET /simulation': () =>
        jsonResponse(200, { simTime: '2026-12-11T10:05:00Z', speed: 60, paused: true }),
    })
    renderWithProviders(<HouseSummary />)

    expect(await screen.findByText('8,0 °C')).toBeInTheDocument()
    expect(screen.getByText('1.280 W')).toBeInTheDocument()
    expect(screen.getByText('13:05')).toBeInTheDocument() // İstanbul saati
    expect(screen.getByText('60×')).toBeInTheDocument()
    expect(screen.getByText('Duraklatıldı')).toBeInTheDocument()
  })

  it('hidesBadgeAtNormalSpeed', async () => {
    mockApi({
      'GET /sensors': () => jsonResponse(200, [outdoor, totalPower]),
      'GET /simulation': () =>
        jsonResponse(200, { simTime: '2026-12-11T10:05:00Z', speed: 1, paused: false }),
    })
    renderWithProviders(<HouseSummary />)
    expect(await screen.findByText('13:05')).toBeInTheDocument()
    expect(screen.queryByText('1×')).not.toBeInTheDocument()
    expect(screen.queryByText('Duraklatıldı')).not.toBeInTheDocument()
  })
})
