import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import AutomationsPage from './AutomationsPage'
import { jsonResponse, mockApi, renderWithProviders } from '../test/render'
import { light, outdoor, rooms, salonTemp, thermostat } from '../test/fixtures'
import type { Rule } from '../api/types'

const OWNER = { id: 1, username: 'admin', displayName: 'Ev Sahibi', role: 'OWNER' }
const MEMBER = { id: 2, username: 'uye', displayName: 'Üye', role: 'MEMBER' }

const hot: Rule = {
  id: 7,
  name: 'Salon çok sıcak',
  enabled: false,
  trigger: { type: 'SENSOR_THRESHOLD', sensorId: 1, op: 'GT', value: 26 },
  conditions: [],
  actions: [{ type: 'NOTIFY', message: 'Sıcak', level: 'INFO' }],
  cooldownSeconds: 600,
  lastFiredAt: null,
}

type Calls = { method: string; path: string; body: unknown }[]

function setup(me = OWNER, extra: Record<string, (init?: RequestInit) => Response> = {}) {
  const calls: Calls = []
  const record =
    (method: string, path: string, response: (body: unknown) => Response) => (init?: RequestInit) => {
      const body = init?.body ? JSON.parse(String(init.body)) : undefined
      calls.push({ method, path, body })
      return response(body)
    }
  mockApi({
    'GET /auth/me': () => jsonResponse(200, me),
    'GET /automations': () => jsonResponse(200, [hot]),
    'GET /sensors': () => jsonResponse(200, [salonTemp, outdoor]),
    'GET /rooms': () => jsonResponse(200, rooms(light, thermostat)),
    'GET /scenes': () => jsonResponse(200, [{ id: 1, name: 'Eve geldim', sortOrder: 1, actions: [] }]),
    'PATCH /automations/7/enabled': record('PATCH', '/automations/7/enabled', (b) =>
      jsonResponse(200, { ...hot, enabled: (b as { enabled: boolean }).enabled }),
    ),
    'DELETE /automations/7': record('DELETE', '/automations/7', () => new Response(null, { status: 204 })),
    'POST /automations': record('POST', '/automations', (b) =>
      jsonResponse(201, { ...(b as object), id: 8, lastFiredAt: null }),
    ),
    ...extra,
  })
  renderWithProviders(<AutomationsPage />)
  return calls
}

describe('AutomationsPage', () => {
  beforeEach(() => vi.restoreAllMocks())

  it('listsRulesAndTogglesEnabled', async () => {
    const calls = setup()
    const card = (await screen.findByRole('heading', { name: 'Salon çok sıcak' })).closest('article')!
    expect(within(card).getByText(/Salon Sıcaklığı 26 °C üstüne çıkınca/)).toBeInTheDocument()
    expect(within(card).getByText(/Henüz çalışmadı · Bekleme 10 dk/)).toBeInTheDocument()

    await userEvent.click(within(card).getByRole('switch', { name: 'Salon çok sıcak etkin' }))

    await waitFor(() =>
      expect(calls).toContainEqual({
        method: 'PATCH',
        path: '/automations/7/enabled',
        body: { enabled: true },
      }),
    )
    await waitFor(() => expect(within(card).getByRole('switch')).toHaveAttribute('aria-checked', 'true'))
  })

  it('memberSeesReadOnlyList', async () => {
    setup(MEMBER)
    await screen.findByRole('heading', { name: 'Salon çok sıcak' })
    await waitFor(() => expect(screen.getByText('Kapalı')).toBeInTheDocument())
    expect(screen.queryByRole('button', { name: 'Yeni otomasyon' })).not.toBeInTheDocument()
    expect(screen.queryByRole('switch')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Düzenle' })).not.toBeInTheDocument()
  })

  it('createsRuleFromEditor', async () => {
    const calls = setup()
    await userEvent.click(await screen.findByRole('button', { name: 'Yeni otomasyon' }))
    const form = screen.getByRole('form', { name: 'Otomasyon düzenleyici' })

    await userEvent.type(within(form).getByLabelText('Ad'), 'Dışarısı soğuk')
    await userEvent.selectOptions(within(form).getByLabelText('Sensör'), 'Dış Sıcaklık')
    await userEvent.selectOptions(within(form).getByLabelText('Yön'), 'altına inince')
    const threshold = within(form).getByLabelText('Eşik')
    await userEvent.clear(threshold)
    await userEvent.type(threshold, '5')
    await userEvent.type(within(form).getByLabelText('Aksiyon 1 mesajı'), 'Soğuk')
    const cooldown = within(form).getByLabelText('Bekleme süresi (dakika)')
    await userEvent.clear(cooldown)
    await userEvent.type(cooldown, '10')
    await userEvent.click(within(form).getByRole('button', { name: 'Kaydet' }))

    await waitFor(() =>
      expect(calls.find((c) => c.method === 'POST')?.body).toEqual({
        name: 'Dışarısı soğuk',
        enabled: true,
        trigger: { type: 'SENSOR_THRESHOLD', sensorId: 15, op: 'LT', value: 5 },
        conditions: [],
        actions: [{ type: 'NOTIFY', message: 'Soğuk', level: 'INFO' }],
        cooldownSeconds: 600,
      }),
    )
    expect(await screen.findByRole('status')).toHaveTextContent('Otomasyon kaydedildi')
  })

  it('addsConditionAndDeviceAction', async () => {
    const calls = setup()
    await userEvent.click(await screen.findByRole('button', { name: 'Yeni otomasyon' }))
    const form = screen.getByRole('form', { name: 'Otomasyon düzenleyici' })
    await userEvent.type(within(form).getByLabelText('Ad'), 'Akşam')
    await userEvent.selectOptions(within(form).getByLabelText('Tetikleyici'), 'Saat')
    await userEvent.click(within(form).getByRole('button', { name: 'Koşul ekle' }))
    await userEvent.selectOptions(within(form).getByLabelText('Aksiyon 1 türü'), 'Cihaz komutu')
    await userEvent.selectOptions(within(form).getByLabelText('Aksiyon 1 cihazı'), 'Salon Kliması')
    await userEvent.selectOptions(within(form).getByLabelText('Aksiyon 1 komutu'), 'Mod: Isıtma')
    await userEvent.click(within(form).getByRole('button', { name: 'Kaydet' }))

    await waitFor(() =>
      expect(calls.find((c) => c.method === 'POST')?.body).toMatchObject({
        trigger: { type: 'TIME', at: '08:00', days: [] },
        conditions: [{ type: 'TIME_RANGE', from: '08:00', to: '23:00' }],
        actions: [{ type: 'DEVICE_COMMAND', deviceId: 2, action: 'SET_MODE', value: 'HEAT' }],
      }),
    )
  })

  it('showsServerValidationError', async () => {
    setup(OWNER, {
      'POST /automations': () => jsonResponse(400, { detail: 'Ad 1 ile 100 karakter arasında olmalı' }),
    })
    await userEvent.click(await screen.findByRole('button', { name: 'Yeni otomasyon' }))
    const form = screen.getByRole('form', { name: 'Otomasyon düzenleyici' })
    await userEvent.click(within(form).getByRole('button', { name: 'Kaydet' }))

    expect(await within(form).findByRole('alert')).toHaveTextContent('Ad 1 ile 100 karakter arasında olmalı')
  })

  it('deletesAfterConfirm', async () => {
    const calls = setup()
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
    await userEvent.click(await screen.findByRole('button', { name: 'Sil' }))

    expect(confirm).toHaveBeenCalledWith('‘Salon çok sıcak’ otomasyonu silinsin mi?')
    await waitFor(() =>
      expect(calls).toContainEqual({ method: 'DELETE', path: '/automations/7', body: undefined }),
    )
  })
})
