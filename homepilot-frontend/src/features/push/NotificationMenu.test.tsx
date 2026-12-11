import { afterEach, describe, expect, it } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { NotificationMenu } from './NotificationMenu'
import { installPushEnv, removePushEnv } from './pushTestEnv'
import { jsonResponse, mockApi, renderWithProviders } from '../../test/render'

const PUBLIC_KEY = 'BJa3c8bCLWosdSBhcOoEiiLcgcLMF6HF-k-e_-aTwG0gToIkImr5oc4HYVzDcqPFA1R2158xni6vN-2CGtEjnBw'

function decodeKey(key: string) {
  const b64 = key.replace(/-/g, '+').replace(/_/g, '/')
  return Uint8Array.from(atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4)), (c) => c.charCodeAt(0))
}

async function openMenu() {
  await userEvent.click(screen.getByRole('button', { name: 'Bildirimler' }))
}

afterEach(removePushEnv)

describe('NotificationMenu', () => {
  it('enablesWithWarningLevelByDefault', async () => {
    const env = installPushEnv()
    const subs: { endpoint: string; level: string }[] = []
    let putBody: Record<string, unknown> | undefined
    mockApi({
      'GET /push/config': () => jsonResponse(200, { enabled: true, publicKey: PUBLIC_KEY }),
      'GET /push/subscriptions': () => jsonResponse(200, subs),
      'PUT /push/subscriptions': (init) => {
        putBody = JSON.parse(String(init?.body))
        subs.splice(0, subs.length, { endpoint: env.endpoint, level: String(putBody!.level) })
        return jsonResponse(200, subs[0])
      },
    })
    renderWithProviders(<NotificationMenu />)
    await openMenu()

    await userEvent.click(await screen.findByRole('button', { name: 'Bildirimleri aç' }))

    expect(env.requestPermission).toHaveBeenCalled()
    expect(env.subscribe).toHaveBeenCalledWith({
      userVisibleOnly: true,
      applicationServerKey: decodeKey(PUBLIC_KEY),
    })
    expect(putBody).toEqual({
      endpoint: env.endpoint,
      keys: { p256dh: 'pk-test', auth: 'au-test' },
      level: 'WARNING',
    })
    expect(await screen.findByText('Bu cihazda bildirimler açık')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Yalnızca uyarılar' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('changesLevel', async () => {
    const env = installPushEnv({ permission: 'granted', existing: true })
    const subs = [{ endpoint: env.endpoint, level: 'WARNING' }]
    let putBody: Record<string, unknown> | undefined
    mockApi({
      'GET /push/config': () => jsonResponse(200, { enabled: true, publicKey: PUBLIC_KEY }),
      'GET /push/subscriptions': () => jsonResponse(200, subs),
      'PUT /push/subscriptions': (init) => {
        putBody = JSON.parse(String(init?.body))
        subs[0] = { endpoint: env.endpoint, level: String(putBody!.level) }
        return jsonResponse(200, subs[0])
      },
    })
    renderWithProviders(<NotificationMenu />)
    await openMenu()

    await userEvent.click(await screen.findByRole('button', { name: 'Tüm bildirimler' }))

    expect(putBody).toMatchObject({ endpoint: env.endpoint, level: 'ALL' })
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Tüm bildirimler' })).toHaveAttribute('aria-pressed', 'true'),
    )
  })

  it('disables', async () => {
    const env = installPushEnv({ permission: 'granted', existing: true })
    let subs = [{ endpoint: env.endpoint, level: 'ALL' }]
    let deleteBody: unknown
    mockApi({
      'GET /push/config': () => jsonResponse(200, { enabled: true, publicKey: PUBLIC_KEY }),
      'GET /push/subscriptions': () => jsonResponse(200, subs),
      'DELETE /push/subscriptions': (init) => {
        deleteBody = JSON.parse(String(init?.body))
        subs = []
        return new Response(null, { status: 204 })
      },
    })
    renderWithProviders(<NotificationMenu />)
    await openMenu()

    await userEvent.click(await screen.findByRole('button', { name: 'Kapat' }))

    expect(deleteBody).toEqual({ endpoint: env.endpoint })
    expect(env.unsubscribe).toHaveBeenCalled()
    expect(await screen.findByRole('button', { name: 'Bildirimleri aç' })).toBeInTheDocument()
  })

  it('explainsDeniedPermission', async () => {
    installPushEnv({ permission: 'denied' })
    mockApi({
      'GET /push/config': () => jsonResponse(200, { enabled: true, publicKey: PUBLIC_KEY }),
      'GET /push/subscriptions': () => jsonResponse(200, []),
    })
    renderWithProviders(<NotificationMenu />)
    await openMenu()

    expect(
      await screen.findByText(
        'Bildirim izni kapalı. Tarayıcı ayarlarından bu site için bildirimlere izin verin',
      ),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Bildirimleri aç' })).not.toBeInTheDocument()
  })

  it('explainsPermissionRefusedAfterAsking', async () => {
    const env = installPushEnv({ grant: 'denied' })
    mockApi({
      'GET /push/config': () => jsonResponse(200, { enabled: true, publicKey: PUBLIC_KEY }),
      'GET /push/subscriptions': () => jsonResponse(200, []),
    })
    renderWithProviders(<NotificationMenu />)
    await openMenu()

    await userEvent.click(await screen.findByRole('button', { name: 'Bildirimleri aç' }))

    expect(await screen.findByText(/Bildirim izni kapalı/)).toBeInTheDocument()
    expect(env.subscribe).not.toHaveBeenCalled()
  })

  it('explainsDismissedPermissionPrompt', async () => {
    const env = installPushEnv({ grant: 'default' })
    mockApi({
      'GET /push/config': () => jsonResponse(200, { enabled: true, publicKey: PUBLIC_KEY }),
      'GET /push/subscriptions': () => jsonResponse(200, []),
    })
    renderWithProviders(<NotificationMenu />)
    await openMenu()

    await userEvent.click(await screen.findByRole('button', { name: 'Bildirimleri aç' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('İzin verilmedi')
    expect(screen.getByRole('button', { name: 'Bildirimleri aç' })).toBeInTheDocument()
    expect(env.subscribe).not.toHaveBeenCalled()
  })

  it('releasesSubscriptionLeftByAnotherAccount', async () => {
    const env = installPushEnv({ permission: 'granted', existing: true })
    mockApi({
      'GET /push/config': () => jsonResponse(200, { enabled: true, publicKey: PUBLIC_KEY }),
      'GET /push/subscriptions': () => jsonResponse(200, []),
    })
    renderWithProviders(<NotificationMenu />)
    await openMenu()

    expect(await screen.findByRole('button', { name: 'Bildirimleri aç' })).toBeInTheDocument()
    await waitFor(() => expect(env.unsubscribe).toHaveBeenCalled())
  })

  it('browserSubscribeErrorIsShownInTurkish', async () => {
    const env = installPushEnv()
    env.subscribe.mockRejectedValueOnce(
      new DOMException('Registration failed - permission denied', 'NotAllowedError'),
    )
    mockApi({
      'GET /push/config': () => jsonResponse(200, { enabled: true, publicKey: PUBLIC_KEY }),
      'GET /push/subscriptions': () => jsonResponse(200, []),
    })
    renderWithProviders(<NotificationMenu />)
    await openMenu()

    await userEvent.click(await screen.findByRole('button', { name: 'Bildirimleri aç' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Bildirimler bu tarayıcıda açılamadı')
    expect(screen.queryByText(/Registration failed/)).not.toBeInTheDocument()
  })

  it('explainsIosHomeScreenRequirement', async () => {
    installPushEnv({
      push: false,
      userAgent:
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
    })
    mockApi({})
    renderWithProviders(<NotificationMenu />)
    await openMenu()

    expect(
      await screen.findByText("iPhone'da bildirim için önce Paylaş → Ana Ekrana Ekle"),
    ).toBeInTheDocument()
  })

  it('explainsUnsupportedBrowser', async () => {
    installPushEnv({ push: false })
    mockApi({})
    renderWithProviders(<NotificationMenu />)
    await openMenu()

    expect(await screen.findByText('Bu tarayıcı bildirimleri desteklemiyor')).toBeInTheDocument()
  })

  it('explainsServerDisabled', async () => {
    installPushEnv()
    mockApi({
      'GET /push/config': () => jsonResponse(200, { enabled: false, publicKey: null }),
      'GET /push/subscriptions': () => jsonResponse(200, []),
    })
    renderWithProviders(<NotificationMenu />)
    await openMenu()

    expect(await screen.findByText('Bildirimler sunucuda ayarlanmamış')).toBeInTheDocument()
  })

  it('closesOnEscape', async () => {
    installPushEnv({ push: false })
    mockApi({})
    renderWithProviders(<NotificationMenu />)
    await openMenu()
    expect(await screen.findByText('Bu tarayıcı bildirimleri desteklemiyor')).toBeInTheDocument()

    await userEvent.keyboard('{Escape}')

    expect(screen.queryByText('Bu tarayıcı bildirimleri desteklemiyor')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Bildirimler' })).toHaveFocus()
  })
})
