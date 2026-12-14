import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useQuery } from '@tanstack/react-query'
import { AppRoutes } from '../../App'
import { api } from '../../api/client'
import { jsonResponse, mockApi, renderWithProviders } from '../../test/render'

const owner = { id: 1, username: 'admin', displayName: 'Ev Sahibi', role: 'OWNER' }

describe('LoginPage', () => {
  it('showsErrorOnWrongPassword', async () => {
    mockApi({
      'GET /auth/me': () => jsonResponse(401, { detail: 'Giriş yapmanız gerekiyor' }),
      'POST /auth/login': () => jsonResponse(401, { detail: 'Kullanıcı adı veya şifre hatalı' }),
    })
    renderWithProviders(<AppRoutes />, { route: '/login' })

    await userEvent.type(await screen.findByLabelText('Kullanıcı adı'), 'admin')
    await userEvent.type(screen.getByLabelText('Şifre'), 'yanlis-sifre')
    await userEvent.click(screen.getByRole('button', { name: 'Giriş yap' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Kullanıcı adı veya şifre hatalı')
  })

  it('navigatesHomeOnSuccess', async () => {
    let loggedIn = false
    mockApi({
      'GET /auth/me': () => (loggedIn ? jsonResponse(200, owner) : jsonResponse(401, {})),
      'POST /auth/login': (init) => {
        expect(JSON.parse(String(init!.body))).toEqual({ username: 'admin', password: 'admin-pass-123' })
        loggedIn = true
        return jsonResponse(200, owner)
      },
      'GET /rooms': () => jsonResponse(200, []),
    })
    renderWithProviders(<AppRoutes />, { route: '/login' })

    await userEvent.type(await screen.findByLabelText('Kullanıcı adı'), 'admin')
    await userEvent.type(screen.getByLabelText('Şifre'), 'admin-pass-123')
    await userEvent.click(screen.getByRole('button', { name: 'Giriş yap' }))

    expect(await screen.findByText('Ev Sahibi')).toBeInTheDocument()
  })

  it('redirectsToLoginWhenNotLoggedIn', async () => {
    mockApi({ 'GET /auth/me': () => jsonResponse(401, {}) })
    renderWithProviders(<AppRoutes />, { route: '/' })
    expect(await screen.findByRole('button', { name: 'Giriş yap' })).toBeInTheDocument()
  })

  it('redirectsToLoginOn401', async () => {
    // Oturum açıkken bir API isteği 401 dönerse (oturum süresi doldu) giriş sayfasına gidilmeli.
    mockApi({
      'GET /auth/me': () => jsonResponse(200, owner),
      'GET /protected': () => jsonResponse(401, {}),
    })
    function Protected() {
      useQuery({ queryKey: ['protected'], queryFn: () => api('/protected') })
      return <p>korumalı içerik</p>
    }
    const { client } = renderWithProviders(<AppRoutes home={<Protected />} />, { route: '/' })

    expect(await screen.findByRole('button', { name: 'Giriş yap' })).toBeInTheDocument()
    expect(client.getQueryData(['me'])).toBeNull()
  })

  it('forgotPasswordSendsRequestToOwner', async () => {
    let sent: unknown = null
    mockApi({
      'GET /auth/me': () => jsonResponse(401, {}),
      'POST /auth/forgot': (init) => {
        sent = JSON.parse(String(init!.body))
        return new Response(null, { status: 204 })
      },
    })
    renderWithProviders(<AppRoutes />, { route: '/login' })

    await userEvent.type(await screen.findByLabelText('Kullanıcı adı'), 'cocuk')
    await userEvent.click(screen.getByRole('button', { name: 'Şifremi unuttum' }))
    // yazılan kullanıcı adı taşınır
    expect(screen.getByLabelText('Kullanıcı adı')).toHaveValue('cocuk')
    await userEvent.click(screen.getByRole('button', { name: 'İstek gönder' }))

    expect(await screen.findByRole('status')).toHaveTextContent('ev sahibine iletildi')
    expect(sent).toEqual({ username: 'cocuk' })
    await userEvent.click(screen.getByRole('button', { name: 'Girişe dön' }))
    expect(screen.getByRole('button', { name: 'Giriş yap' })).toBeInTheDocument()
  })

  it('ownerRecoversWithCode', async () => {
    let sent: unknown = null
    mockApi({
      'GET /auth/me': () => jsonResponse(401, {}),
      'POST /auth/recover': (init) => {
        sent = JSON.parse(String(init!.body))
        return new Response(null, { status: 204 })
      },
    })
    renderWithProviders(<AppRoutes />, { route: '/login' })

    await userEvent.type(await screen.findByLabelText('Kullanıcı adı'), 'anne')
    await userEvent.click(screen.getByRole('button', { name: 'Şifremi unuttum' }))
    await userEvent.click(screen.getByRole('button', { name: 'kurtarma kodunla sıfırla' }))
    expect(screen.getByLabelText('Kullanıcı adı')).toHaveValue('anne')
    await userEvent.type(screen.getByLabelText('Kurtarma kodu'), 'ABCD-2345')
    await userEvent.type(screen.getByLabelText('Yeni şifre'), 'yeni-sifre')
    await userEvent.click(screen.getByRole('button', { name: 'Şifremi sıfırla' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Şifren değişti')
    expect(sent).toEqual({ username: 'anne', code: 'ABCD-2345', newPassword: 'yeni-sifre' })
    await userEvent.click(screen.getByRole('button', { name: 'Girişe git' }))
    expect(screen.getByLabelText('Kullanıcı adı')).toHaveValue('anne')
    expect(screen.getByRole('button', { name: 'Giriş yap' })).toBeInTheDocument()
  })

  it('wrongRecoveryCodeShowsError', async () => {
    mockApi({
      'GET /auth/me': () => jsonResponse(401, {}),
      'POST /auth/recover': () => jsonResponse(401, { detail: 'Kullanıcı adı veya kurtarma kodu hatalı' }),
    })
    renderWithProviders(<AppRoutes />, { route: '/login' })

    await userEvent.click(await screen.findByRole('button', { name: 'Şifremi unuttum' }))
    await userEvent.click(screen.getByRole('button', { name: 'kurtarma kodunla sıfırla' }))
    await userEvent.type(screen.getByLabelText('Kullanıcı adı'), 'anne')
    await userEvent.type(screen.getByLabelText('Kurtarma kodu'), 'AAAA-AAAA')
    await userEvent.type(screen.getByLabelText('Yeni şifre'), 'yeni-sifre')
    await userEvent.click(screen.getByRole('button', { name: 'Şifremi sıfırla' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('kurtarma kodu hatalı')
  })

  it('showsPosterBesideTheForm', async () => {
    mockApi({ 'GET /auth/me': () => jsonResponse(401, {}) })
    renderWithProviders(<AppRoutes />, { route: '/login' })
    expect(await screen.findByRole('img', { name: /akıllı ev çizimi/i })).toBeInTheDocument()
    expect(screen.getByRole('list', { name: 'Neler var' }).children).toHaveLength(4)
    expect(screen.getByRole('button', { name: 'Giriş yap' })).toBeInTheDocument()
  })
})
