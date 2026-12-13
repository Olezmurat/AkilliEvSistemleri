import { afterEach, describe, expect, it } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router'
import { Header } from './Header'
import { RequireAuth } from '../features/auth/RequireAuth'
import { ME_KEY } from '../features/auth/useMe'
import { installPushEnv, removePushEnv } from '../features/push/pushTestEnv'
import { jsonResponse, mockApi, renderWithProviders } from '../test/render'
import type { Me } from '../api/types'

const owner: Me = { id: 1, username: 'admin', displayName: 'Ev Sahibi', role: 'OWNER' }

afterEach(removePushEnv)

describe('Header', () => {
  it('logoutUnsubscribesFirst', async () => {
    const env = installPushEnv({ permission: 'granted', existing: true })
    const calls: string[] = []
    mockApi({
      'DELETE /push/subscriptions': (init) => {
        calls.push('DELETE ' + JSON.parse(String(init?.body)).endpoint)
        return new Response(null, { status: 204 })
      },
      'POST /auth/logout': () => {
        calls.push('LOGOUT')
        return new Response(null, { status: 204 })
      },
    })
    const { client } = renderWithProviders(<Header />)
    client.setQueryData(ME_KEY, owner)

    await userEvent.click(await screen.findByRole('button', { name: 'Çıkış' }))

    await waitFor(() => expect(calls).toEqual(['DELETE ' + env.endpoint, 'LOGOUT']))
    expect(env.unsubscribe).toHaveBeenCalled()
  })

  it('logoutReturnsToLoginPage', async () => {
    // Korumalı sayfa açıkken çıkış yapılınca giriş sayfasına dönülür (önbellek temizlenince
    // koruma, oturumun kapandığını görmeli).
    mockApi({
      'GET /auth/me': () => jsonResponse(200, owner),
      'POST /auth/logout': () => new Response(null, { status: 204 }),
    })
    const { client } = renderWithProviders(
      <Routes>
        <Route
          path="/"
          element={
            <RequireAuth>
              <Header />
            </RequireAuth>
          }
        />
        <Route path="/login" element={<p>Giriş sayfası</p>} />
      </Routes>,
    )
    client.setQueryData(ME_KEY, owner)

    await userEvent.click(await screen.findByRole('button', { name: 'Çıkış' }))

    expect(await screen.findByText('Giriş sayfası')).toBeInTheDocument()
  })

  it('logoutProceedsWhenUnsubscribeFails', async () => {
    installPushEnv({ permission: 'granted', existing: true })
    const calls: string[] = []
    mockApi({
      'DELETE /push/subscriptions': () => jsonResponse(500, { detail: 'bozuk' }),
      'POST /auth/logout': () => {
        calls.push('LOGOUT')
        return new Response(null, { status: 204 })
      },
    })
    const { client } = renderWithProviders(<Header />)
    client.setQueryData(ME_KEY, owner)

    await userEvent.click(await screen.findByRole('button', { name: 'Çıkış' }))

    await waitFor(() => expect(calls).toEqual(['LOGOUT']))
  })
})

describe('Header düzeni', () => {
  it('allNavLinksReachable', async () => {
    mockApi({})
    const { client } = renderWithProviders(<Header />)
    client.setQueryData(ME_KEY, owner)
    const nav = await screen.findByRole('navigation', { name: 'Ana gezinme' })
    for (const name of ['Pano', 'Geçmiş', 'Otomasyonlar', 'Ayarlar']) {
      expect(within(nav).getByRole('link', { name })).toBeInTheDocument()
    }
    expect(within(nav).getByRole('link', { name: 'Pano' })).toHaveAttribute('aria-current', 'page')
  })

  it('memberDoesNotSeeSettings', async () => {
    mockApi({})
    const { client } = renderWithProviders(<Header />)
    client.setQueryData(ME_KEY, { ...owner, role: 'MEMBER' })
    const nav = await screen.findByRole('navigation', { name: 'Ana gezinme' })
    expect(within(nav).queryByRole('link', { name: 'Ayarlar' })).not.toBeInTheDocument()
  })

  it('iconButtonsHaveNames', async () => {
    mockApi({})
    const { client } = renderWithProviders(<Header />)
    client.setQueryData(ME_KEY, owner)
    for (const name of ['Bildirimler', 'Koyu temaya geç', 'Çıkış']) {
      expect(await screen.findByRole('button', { name })).toBeInTheDocument()
    }
    // Dar ekranda yazısı gizlenen çıkış düğmesinin adı yine okunur
    expect(screen.getByRole('button', { name: 'Çıkış' })).toHaveAttribute('aria-label', 'Çıkış')
  })
})
