import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DemoPanel } from './DemoPanel'
import { StartDemoButton } from './StartDemoButton'
import { jsonResponse, mockApi, renderWithProviders } from '../../test/render'
import type { DemoState } from '../../api/types'

const OWNER = { id: 1, username: 'admin', displayName: 'Ev Sahibi', role: 'OWNER' }
const MEMBER = { id: 2, username: 'uye', displayName: 'Üye', role: 'MEMBER' }

const STEPS = ['Akşam', 'Elle kontrol', 'Hareket', 'Soğuma', 'İyi geceler', 'Geçmiş', 'Kapanış'].map(
  (title) => ({ title, hint: `${title} ipucu`, say: `${title} notu` }),
)
const state = (over: Partial<DemoState> = {}): DemoState => ({
  active: true,
  step: 0,
  running: false,
  steps: STEPS,
  ...over,
})

afterEach(() => vi.restoreAllMocks())

describe('DemoPanel', () => {
  it('panelHiddenWhenDemoMissing', async () => {
    const calls: string[] = []
    mockApi({
      'GET /auth/me': () => jsonResponse(200, OWNER),
      'GET /demo': () => {
        calls.push('demo')
        return jsonResponse(404, { detail: 'Bulunamadı' })
      },
    })
    renderWithProviders(
      <>
        <DemoPanel />
        <StartDemoButton />
      </>,
    )
    await waitFor(() => expect(calls).toEqual(['demo']))
    expect(screen.queryByRole('region', { name: 'Sunum' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Sunumu başlat' })).not.toBeInTheDocument()
  })

  it('panelOnlyForOwner', async () => {
    const calls: string[] = []
    mockApi({
      'GET /auth/me': () => {
        calls.push('me')
        return jsonResponse(200, MEMBER)
      },
      'GET /demo': () => {
        calls.push('demo')
        return jsonResponse(200, state())
      },
    })
    renderWithProviders(<DemoPanel />)
    await waitFor(() => expect(calls).toContain('me'))
    await new Promise((r) => setTimeout(r, 50))
    expect(calls).not.toContain('demo')
    expect(screen.queryByRole('region', { name: 'Sunum' })).not.toBeInTheDocument()
  })

  it('showsStepAndAdvances', async () => {
    let posted = 0
    mockApi({
      'GET /auth/me': () => jsonResponse(200, OWNER),
      'GET /demo': () => jsonResponse(200, state()),
      'POST /demo/next': () => {
        posted++
        return jsonResponse(200, state({ step: 1 }))
      },
    })
    renderWithProviders(<DemoPanel />)

    expect(await screen.findByText('Hazır')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Sonraki adım' }))

    expect(await screen.findByText('1/7')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Akşam' })).toBeInTheDocument()
    expect(screen.getByText('Akşam ipucu')).toBeInTheDocument()
    expect(posted).toBe(1)
  })

  it('keyboardAdvances', async () => {
    let posted = 0
    mockApi({
      'GET /auth/me': () => jsonResponse(200, OWNER),
      'GET /demo': () => jsonResponse(200, state()),
      'POST /demo/next': () => {
        posted++
        return jsonResponse(200, state({ step: posted }))
      },
    })
    renderWithProviders(
      <>
        <input aria-label="Arama" />
        <DemoPanel />
      </>,
    )
    await screen.findByText('Hazır')

    await userEvent.keyboard('{ArrowRight}')
    await waitFor(() => expect(posted).toBe(1))

    await userEvent.click(screen.getByRole('textbox', { name: 'Arama' }))
    await userEvent.keyboard('{ArrowRight}')
    await new Promise((r) => setTimeout(r, 50))
    expect(posted).toBe(1)
  })

  it('nextButtonDisabledWhileRunning', async () => {
    mockApi({
      'GET /auth/me': () => jsonResponse(200, OWNER),
      'GET /demo': () => jsonResponse(200, state({ step: 4, running: true })),
    })
    renderWithProviders(<DemoPanel />)
    const button = await screen.findByRole('button', { name: 'Sürüyor' })
    expect(button).toBeDisabled()
  })

  it('startButtonStartsDemo', async () => {
    let started = false
    mockApi({
      'GET /auth/me': () => jsonResponse(200, OWNER),
      'GET /demo': () => jsonResponse(200, state({ active: false })),
      'POST /demo/start': () => {
        started = true
        return jsonResponse(200, state())
      },
    })
    renderWithProviders(<StartDemoButton />)
    await userEvent.click(await screen.findByRole('button', { name: 'Sunumu başlat' }))
    await waitFor(() => expect(started).toBe(true))
  })
})
