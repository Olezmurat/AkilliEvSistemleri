import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router'
import SettingsPage from './SettingsPage'
import { Header } from '../components/Header'
import { jsonResponse, mockApi, renderWithProviders } from '../test/render'
import type { User } from '../api/types'

const OWNER = { id: 1, username: 'admin', displayName: 'Ev Sahibi', role: 'OWNER' }
const MEMBER = { id: 2, username: 'uye', displayName: 'Üye', role: 'MEMBER' }

const users: User[] = [
  {
    id: 1,
    username: 'admin',
    displayName: 'Ev Sahibi',
    role: 'OWNER',
    enabled: true,
    createdAt: '2026-12-01T10:00:00Z',
    roomId: null,
    resetRequestedAt: null,
  },
  {
    id: 2,
    username: 'ayse',
    displayName: 'Ayşe',
    role: 'MEMBER',
    enabled: false,
    createdAt: '2026-12-02T10:00:00Z',
    roomId: null,
    resetRequestedAt: null,
  },
]

const sim = { simTime: '2026-12-11T10:00:00Z', speed: 1, paused: false, outdoorProfile: 'BAHAR' }

type Calls = { method: string; path: string; body: unknown }[]

function setup(
  me = OWNER,
  extra: Record<string, (init?: RequestInit) => Response> = {},
  initial: User[] = users,
) {
  const calls: Calls = []
  const record =
    (method: string, path: string, response: (body: unknown) => Response) => (init?: RequestInit) => {
      const body = init?.body ? JSON.parse(String(init.body)) : undefined
      calls.push({ method, path, body })
      return response(body)
    }
  let list = initial
  mockApi({
    'GET /auth/me': () => jsonResponse(200, me),
    'GET /simulation': () => jsonResponse(200, sim),
    'GET /users': () => jsonResponse(200, list),
    'PUT /simulation': record('PUT', '/simulation', (b) => jsonResponse(200, { ...sim, ...(b as object) })),
    'POST /users': record('POST', '/users', (b) => {
      const created = { ...(b as object), id: 3, enabled: true, createdAt: '2026-12-11T10:00:00Z' } as User
      list = [...users, created]
      return jsonResponse(201, created)
    }),
    'PUT /users/2': record('PUT', '/users/2', (b) => jsonResponse(200, { ...users[1], ...(b as object) })),
    ...extra,
  })
  renderWithProviders(
    <Routes>
      <Route path="/" element={<p>Pano sayfası</p>} />
      <Route path="/ayarlar" element={<SettingsPage />} />
    </Routes>,
    { route: '/ayarlar' },
  )
  return calls
}

describe('SettingsPage', () => {
  beforeEach(() => vi.restoreAllMocks())

  it('memberIsRedirectedAndHasNoSettingsLink', async () => {
    setup(MEMBER)
    expect(await screen.findByText('Pano sayfası')).toBeInTheDocument()

    vi.restoreAllMocks()
    mockApi({ 'GET /auth/me': () => jsonResponse(200, MEMBER) })
    const { unmount } = renderWithProviders(<Header />)
    expect(await screen.findByText('Üye')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Ayarlar' })).not.toBeInTheDocument()
    unmount()

    vi.restoreAllMocks()
    mockApi({ 'GET /auth/me': () => jsonResponse(200, OWNER) })
    renderWithProviders(<Header />)
    expect(await screen.findByRole('link', { name: 'Ayarlar' })).toBeInTheDocument()
  })

  it('ownerChangesSeasonAndSpeed', async () => {
    const calls = setup()
    const season = await screen.findByRole('group', { name: 'Mevsim' })
    await userEvent.click(within(season).getByRole('button', { name: /Kış/ }))
    await waitFor(() =>
      expect(calls).toContainEqual({
        method: 'PUT',
        path: '/simulation',
        body: { speed: 1, paused: false, outdoorProfile: 'KIS' },
      }),
    )
    await userEvent.click(
      within(screen.getByRole('group', { name: 'Hız' })).getByRole('button', { name: '10×' }),
    )
    await waitFor(() =>
      expect(calls).toContainEqual({
        method: 'PUT',
        path: '/simulation',
        body: { speed: 10, paused: false, outdoorProfile: 'KIS' },
      }),
    )
  })

  it('ownerCreatesUser', async () => {
    const calls = setup()
    await userEvent.click(await screen.findByRole('button', { name: 'Yeni kullanıcı' }))
    const form = screen.getByRole('form', { name: 'Yeni kullanıcı' })
    await userEvent.type(within(form).getByLabelText('Kullanıcı adı'), 'mehmet')
    await userEvent.type(within(form).getByLabelText('Görünen ad'), 'Mehmet')
    await userEvent.type(within(form).getByLabelText('Şifre'), 'sifre-12345')
    await userEvent.selectOptions(within(form).getByLabelText('Rol'), 'MEMBER')
    await userEvent.click(within(form).getByRole('button', { name: 'Kaydet' }))
    await waitFor(() =>
      expect(calls).toContainEqual({
        method: 'POST',
        path: '/users',
        body: {
          username: 'mehmet',
          displayName: 'Mehmet',
          password: 'sifre-12345',
          role: 'MEMBER',
          roomId: null,
        },
      }),
    )
    expect(await screen.findByText('@mehmet')).toBeInTheDocument()
    expect(screen.queryByRole('form', { name: 'Yeni kullanıcı' })).not.toBeInTheDocument()
  })

  it('lastOwnerErrorIsShown', async () => {
    setup(OWNER, {
      'PUT /users/1': () =>
        jsonResponse(409, { detail: 'Son ev sahibi silinemez, kapatılamaz veya yetkisi düşürülemez' }),
    })
    const row = (await screen.findByText('@admin')).closest('li')!
    await userEvent.click(within(row).getByRole('button', { name: 'Düzenle' }))
    const form = screen.getByRole('form', { name: 'Kullanıcıyı düzenle' })
    await userEvent.selectOptions(within(form).getByLabelText('Rol'), 'MEMBER')
    await userEvent.click(within(form).getByRole('button', { name: 'Kaydet' }))
    expect(await within(form).findByRole('alert')).toHaveTextContent(
      'Son ev sahibi silinemez, kapatılamaz veya yetkisi düşürülemez',
    )
  })

  it('editLeavesPasswordOutWhenEmpty', async () => {
    const calls = setup()
    const row = (await screen.findByText('@ayse')).closest('li')!
    expect(within(row).getByText('Kapalı')).toBeInTheDocument()
    await userEvent.click(within(row).getByRole('button', { name: 'Düzenle' }))
    const form = screen.getByRole('form', { name: 'Kullanıcıyı düzenle' })
    expect(within(form).getByLabelText('Kullanıcı adı')).toBeDisabled()
    await userEvent.click(within(form).getByRole('checkbox', { name: 'Hesap etkin' }))
    await userEvent.click(within(form).getByRole('button', { name: 'Kaydet' }))
    await waitFor(() =>
      expect(calls).toContainEqual({
        method: 'PUT',
        path: '/users/2',
        body: { displayName: 'Ayşe', role: 'MEMBER', enabled: true, password: null, roomId: null },
      }),
    )
  })

  it('resetRequestLeadsToNewPassword', async () => {
    const forgetful = { ...users[1], enabled: true, resetRequestedAt: '2026-12-13T09:30:00Z' }
    const calls = setup(OWNER, {}, [users[0], forgetful])
    const requests = await screen.findByRole('region', { name: 'Şifre sıfırlama istekleri' })
    // üst menüdeki Ayarlar bağlantısı bekleyen isteği duyurur
    expect(await screen.findByText(/1 şifre sıfırlama isteği/)).toBeInTheDocument()
    await userEvent.click(within(requests).getByRole('button', { name: 'Yeni şifre belirle' }))
    const form = screen.getByRole('form', { name: 'Kullanıcıyı düzenle' })
    const password = within(form).getByLabelText('Yeni şifre (şifresini unuttu)')
    expect(password).toBeRequired()
    await userEvent.type(password, 'yeni-sifre')
    await userEvent.click(within(form).getByRole('button', { name: 'Kaydet' }))
    await waitFor(() =>
      expect(calls).toContainEqual({
        method: 'PUT',
        path: '/users/2',
        body: { displayName: 'Ayşe', role: 'MEMBER', enabled: true, password: 'yeni-sifre', roomId: null },
      }),
    )
  })

  it('ownEditRefreshesSignedInUser', async () => {
    let name = 'Ev Sahibi'
    setup(OWNER, {
      'GET /auth/me': () => jsonResponse(200, { ...OWNER, displayName: name }),
      'PUT /users/1': (init) => {
        name = (JSON.parse(String(init?.body)) as { displayName: string }).displayName
        return jsonResponse(200, { ...users[0], displayName: name })
      },
    })
    const row = (await screen.findByText('@admin')).closest('li')!
    await userEvent.click(within(row).getByRole('button', { name: 'Düzenle' }))
    const form = screen.getByRole('form', { name: 'Kullanıcıyı düzenle' })
    const input = within(form).getByLabelText('Görünen ad')
    await userEvent.clear(input)
    await userEvent.type(input, 'Yeni Ad')
    await userEvent.click(within(form).getByRole('button', { name: 'Kaydet' }))
    expect(await screen.findByRole('banner')).toHaveTextContent('Yeni Ad')
  })
})
