import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ToastProvider } from './Toaster'
import { useToast } from './toast'

function Pusher({ message, level }: { message: string; level?: 'INFO' | 'WARNING' }) {
  const toast = useToast()
  return (
    <button type="button" onClick={() => toast({ message, level })}>
      gönder
    </button>
  )
}

describe('Toaster', () => {
  afterEach(() => vi.useRealTimers())

  it('toastAutoDismisses', () => {
    vi.useFakeTimers()
    render(
      <ToastProvider>
        <Pusher message="Merhaba" />
      </ToastProvider>,
    )
    act(() => screen.getByRole('button', { name: 'gönder' }).click())
    expect(screen.getByRole('status')).toHaveTextContent('Merhaba')

    act(() => vi.advanceTimersByTime(6000))
    expect(screen.queryByText('Merhaba')).not.toBeInTheDocument()
  })

  it('warningUsesAlertRoleAndCanBeClosed', async () => {
    render(
      <ToastProvider>
        <Pusher message="Kapı açık" level="WARNING" />
      </ToastProvider>,
    )
    await userEvent.click(screen.getByRole('button', { name: 'gönder' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Kapı açık')

    await userEvent.click(screen.getByRole('button', { name: 'Bildirimi kapat' }))
    expect(screen.queryByText('Kapı açık')).not.toBeInTheDocument()
  })

  it('showsAtMostFour', async () => {
    render(
      <ToastProvider>
        <Pusher message="x" />
      </ToastProvider>,
    )
    for (let i = 0; i < 6; i++) await userEvent.click(screen.getByRole('button', { name: 'gönder' }))
    expect(screen.getAllByText('x')).toHaveLength(4)
  })
})
