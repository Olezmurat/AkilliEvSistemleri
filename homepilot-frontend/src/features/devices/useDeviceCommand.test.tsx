import { describe, expect, it } from 'vitest'
import { act, renderHook, waitFor } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { useDeviceCommand } from './useDeviceCommand'
import { ROOMS_KEY } from './useRooms'
import { createQueryClient } from '../../queryClient'
import { jsonResponse, mockApi } from '../../test/render'
import { light, rooms } from '../../test/fixtures'
import type { LightState, Room } from '../../api/types'

function setup() {
  const client = createQueryClient()
  client.setQueryData(ROOMS_KEY, rooms(light))
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  const { result } = renderHook(() => useDeviceCommand(), { wrapper })
  const lightState = () => client.getQueryData<Room[]>(ROOMS_KEY)![0].devices[0].state as LightState
  return { client, result, lightState }
}

describe('useDeviceCommand', () => {
  it('appliesOptimisticallyThenServerResult', async () => {
    let release!: () => void
    mockApi({
      'POST /devices/1/commands': () =>
        new Promise((resolve) => {
          release = () =>
            resolve(jsonResponse(200, { ...light, state: { on: true, brightness: 80 }, version: 4 }))
        }),
    })
    const { result, lightState, client } = setup()

    act(() => result.current.mutate({ deviceId: 1, action: 'SET_POWER', value: true }))
    await waitFor(() => expect(lightState().on).toBe(true)) // sunucu yanıtından önce
    release()
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(client.getQueryData<Room[]>(ROOMS_KEY)![0].devices[0].version).toBe(4)
  })

  it('rollsBackOnError', async () => {
    mockApi({ 'POST /devices/1/commands': () => jsonResponse(400, { detail: 'Geçersiz' }) })
    const { result, lightState } = setup()

    act(() => result.current.mutate({ deviceId: 1, action: 'SET_BRIGHTNESS', value: 10 }))

    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(lightState()).toEqual({ on: false, brightness: 80 })
  })
})
