import { describe, expect, it } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SceneBar } from './SceneBar'
import { jsonResponse, mockApi, renderWithProviders } from '../../test/render'
import { light, rooms } from '../../test/fixtures'
import type { Room, Scene } from '../../api/types'

const scenes: Scene[] = [
  { id: 1, name: 'Eve geldim', sortOrder: 1, actions: [] },
  { id: 2, name: 'İyi geceler', sortOrder: 2, actions: [] },
]

describe('SceneBar', () => {
  it('runsSceneAndShowsToast', async () => {
    const lit = { ...light, state: { on: true, brightness: 80 }, version: 4 }
    mockApi({
      'GET /scenes': () => jsonResponse(200, scenes),
      'POST /scenes/1/run': () => jsonResponse(200, { sceneId: 1, applied: [lit], failed: [] }),
    })
    const { client } = renderWithProviders(<SceneBar />)
    client.setQueryData(['rooms'], rooms(light))

    await userEvent.click(await screen.findByRole('button', { name: 'Eve geldim' }))

    expect(await screen.findByRole('status')).toHaveTextContent('‘Eve geldim’ sahnesi uygulandı')
    expect(client.getQueryData<Room[]>(['rooms'])![0].devices[0].version).toBe(4)
  })

  it('disablesButtonWhileRunning', async () => {
    let release!: () => void
    mockApi({
      'GET /scenes': () => jsonResponse(200, scenes),
      'POST /scenes/2/run': () =>
        new Promise((resolve) => {
          release = () => resolve(jsonResponse(200, { sceneId: 2, applied: [], failed: [] }))
        }),
    })
    renderWithProviders(<SceneBar />)
    const button = await screen.findByRole('button', { name: 'İyi geceler' })

    await userEvent.click(button)
    expect(button).toBeDisabled()
    release()
    await waitFor(() => expect(button).toBeEnabled())
  })

  it('showsWarningOnPartialFailure', async () => {
    mockApi({
      'GET /scenes': () => jsonResponse(200, scenes),
      'POST /scenes/2/run': () =>
        jsonResponse(200, {
          sceneId: 2,
          applied: [],
          failed: [
            { deviceId: 5, message: 'x' },
            { deviceId: 6, message: 'y' },
          ],
        }),
    })
    renderWithProviders(<SceneBar />)

    await userEvent.click(await screen.findByRole('button', { name: 'İyi geceler' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('2 cihaz ayarlanamadı')
  })

  it('rendersNothingWithoutScenes', async () => {
    mockApi({ 'GET /scenes': () => jsonResponse(200, []) })
    renderWithProviders(<SceneBar />)
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Sahneler' })).not.toBeInTheDocument())
  })
})
