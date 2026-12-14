import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AccountSafety } from './AccountSafety'
import { jsonResponse, mockApi, renderWithProviders } from '../../test/render'
import type { User } from '../../api/types'

function user(id: number, role: User['role'], enabled = true): User {
  return {
    id,
    username: `k${id}`,
    displayName: `Kişi ${id}`,
    role,
    enabled,
    createdAt: '2026-12-01T10:00:00Z',
    roomId: null,
    resetRequestedAt: null,
  }
}

describe('AccountSafety', () => {
  it('warnsWhenOnlyOneOwner', async () => {
    mockApi({ 'GET /me/recovery-codes': () => jsonResponse(200, { remaining: 0 }) })
    renderWithProviders(
      <AccountSafety users={[user(1, 'OWNER'), user(2, 'OWNER', false), user(3, 'MEMBER')]} />,
    )
    expect(await screen.findByRole('note')).toHaveTextContent('Evde tek ev sahibi var')
    expect(await screen.findByText('Henüz kodun yok.')).toBeInTheDocument()
  })

  it('noWarningWithTwoOwners', async () => {
    mockApi({ 'GET /me/recovery-codes': () => jsonResponse(200, { remaining: 5 }) })
    renderWithProviders(<AccountSafety users={[user(1, 'OWNER'), user(2, 'OWNER')]} />)
    expect(await screen.findByText('Kullanılmamış kod: 5')).toBeInTheDocument()
    expect(screen.queryByRole('note')).not.toBeInTheDocument()
  })

  it('showsGeneratedCodesOnce', async () => {
    let remaining = 0
    mockApi({
      'GET /me/recovery-codes': () => jsonResponse(200, { remaining }),
      'POST /me/recovery-codes': () => {
        remaining = 8
        return jsonResponse(200, { codes: ['AAAA-2222', 'BBBB-3333'] })
      },
    })
    renderWithProviders(<AccountSafety users={[user(1, 'OWNER')]} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Kod üret' }))

    const list = await screen.findByRole('list', { name: 'Kurtarma kodları' })
    expect(list).toHaveTextContent('AAAA-2222')
    expect(await screen.findByText('Kullanılmamış kod: 8')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Kaydettim, gizle' }))
    expect(screen.queryByRole('list', { name: 'Kurtarma kodları' })).not.toBeInTheDocument()
  })
})
