import { render } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router'
import { vi } from 'vitest'
import type { ReactNode } from 'react'
import { createQueryClient } from '../queryClient'
import { ToastProvider } from '../components/Toaster'

export function renderWithProviders(ui: ReactNode, { route = '/' } = {}) {
  const client = createQueryClient()
  client.setDefaultOptions({ queries: { ...client.getDefaultOptions().queries, retry: false } })
  return {
    client,
    ...render(
      <QueryClientProvider client={client}>
        <ToastProvider>
          <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
        </ToastProvider>
      </QueryClientProvider>,
    ),
  }
}

type Handler = (init: RequestInit | undefined) => Response | Promise<Response>

/** URL yolu ("GET /auth/me") → yanıt eşlemesiyle fetch'i taklit eder. */
export function mockApi(routes: Record<string, Handler>) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const path = String(input).replace('/api/v1', '')
    const method = (init?.method ?? 'GET').toUpperCase()
    if (path === '/auth/csrf') {
      document.cookie = 'XSRF-TOKEN=test; path=/'
      return new Response(null, { status: 204 })
    }
    const handler = routes[`${method} ${path}`]
    if (!handler) throw new Error(`Beklenmeyen istek: ${method} ${path}`)
    return handler(init)
  })
}

export function jsonResponse(status: number, body?: unknown) {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}
