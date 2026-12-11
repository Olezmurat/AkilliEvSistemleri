import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AppRoutes } from './App'
import { jsonResponse, mockApi, renderWithProviders } from './test/render'
import { light, rooms, salonTemp } from './test/fixtures'

class CountingEventSource {
  static instances: CountingEventSource[] = []
  closed = false
  onopen = null
  onerror = null
  readonly url: string
  constructor(url: string) {
    this.url = url
    CountingEventSource.instances.push(this)
  }
  addEventListener() {}
  close() {
    this.closed = true
  }
}

describe('AppRoutes', () => {
  beforeEach(() => {
    CountingEventSource.instances = []
    vi.stubGlobal('EventSource', CountingEventSource)
  })
  afterEach(() => vi.unstubAllGlobals())

  it('keepsOneLiveStreamAcrossPages', async () => {
    mockApi({
      'GET /auth/me': () =>
        jsonResponse(200, { id: 1, username: 'admin', displayName: 'Ev Sahibi', role: 'OWNER' }),
      'GET /automations': () => jsonResponse(200, []),
      'GET /sensors': () => jsonResponse(200, [salonTemp]),
      'GET /rooms': () => jsonResponse(200, rooms(light)),
      'GET /scenes': () => jsonResponse(200, []),
      'GET /simulation': () =>
        jsonResponse(200, { simTime: '2026-12-11T10:00:00Z', speed: 1, paused: false }),
    })
    renderWithProviders(<AppRoutes />, { route: '/otomasyonlar' })

    await screen.findByRole('heading', { name: 'Otomasyonlar' })
    expect(CountingEventSource.instances).toHaveLength(1)

    await userEvent.click(screen.getByRole('link', { name: 'Pano' }))
    await screen.findByRole('heading', { name: 'Salon' })
    expect(CountingEventSource.instances).toHaveLength(1)
    expect(CountingEventSource.instances[0].closed).toBe(false)
  })
})
