import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ExitRoomButton, RoomPanel } from './HouseView'
import { renderWithProviders } from '../../test/render'
import { light, rooms } from '../../test/fixtures'

describe('içeri girilen oda', () => {
  it('escapeLeavesTheRoom', async () => {
    const onClose = vi.fn()
    renderWithProviders(<RoomPanel room={rooms(light)[0]} onClose={onClose} />)
    await userEvent.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalled()
  })

  it('exitButtonLeavesTheRoom', async () => {
    const onExit = vi.fn()
    renderWithProviders(<ExitRoomButton roomName="Salon" onExit={onExit} />)
    await userEvent.click(screen.getByRole('button', { name: 'Dışarı çık' }))
    expect(onExit).toHaveBeenCalled()
  })
})
