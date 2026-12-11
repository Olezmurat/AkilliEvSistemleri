import { describe, expect, it, vi } from 'vitest'
import { api, ApiError, UnauthorizedError } from './client'

function json(status: number, body?: unknown) {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

describe('api client', () => {
  it('sendsCsrfHeaderOnPost', async () => {
    document.cookie = 'XSRF-TOKEN=abc123; path=/'
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(json(200, { ok: true }))

    await api('/devices/1/commands', { method: 'POST', body: JSON.stringify({ action: 'SET_POWER' }) })

    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/v1/devices/1/commands')
    const headers = new Headers(init!.headers)
    expect(headers.get('X-XSRF-TOKEN')).toBe('abc123')
    expect(headers.get('Content-Type')).toBe('application/json')
    expect(init!.credentials).toBe('same-origin')
  })

  it('fetchesCsrfTokenWhenCookieMissing', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      if (String(input).endsWith('/auth/csrf')) {
        document.cookie = 'XSRF-TOKEN=fresh; path=/'
        return new Response(null, { status: 204 })
      }
      return json(200, {})
    })

    await api('/auth/logout', { method: 'POST' })

    expect(String(fetchMock.mock.calls[0][0])).toBe('/api/v1/auth/csrf')
    expect(new Headers(fetchMock.mock.calls[1][1]!.headers).get('X-XSRF-TOKEN')).toBe('fresh')
  })

  it('throwsUnauthorizedOn401', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(json(401, { detail: 'Giriş yapmanız gerekiyor' }))
    await expect(api('/auth/me')).rejects.toBeInstanceOf(UnauthorizedError)
  })

  it('throwsApiErrorWithDetail', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      json(400, { detail: 'Parlaklık 0 ile 100 arasında olmalı' }),
    )
    const err = (await api('/devices/1/commands', { method: 'POST' }).catch((e: unknown) => e)) as ApiError
    expect(err).toBeInstanceOf(ApiError)
    expect(err.status).toBe(400)
    expect(err.message).toBe('Parlaklık 0 ile 100 arasında olmalı')
  })

  it('returnsUndefinedOn204', async () => {
    document.cookie = 'XSRF-TOKEN=t; path=/'
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 204 }))
    await expect(api('/auth/logout', { method: 'POST' })).resolves.toBeUndefined()
  })
})
