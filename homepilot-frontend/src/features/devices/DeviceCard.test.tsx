import { describe, expect, it } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DeviceCard } from './DeviceCard'
import { jsonResponse, mockApi, renderWithProviders } from '../../test/render'
import { light, lock, rooms, thermostat } from '../../test/fixtures'
import type { Device } from '../../api/types'

function captureCommands(device: Device) {
  const bodies: unknown[] = []
  mockApi({
    [`POST /devices/${device.id}/commands`]: (init) => {
      bodies.push(JSON.parse(String(init!.body)))
      return jsonResponse(200, { ...device, version: device.version + 1 })
    },
  })
  return bodies
}

describe('DeviceCard', () => {
  it('lightToggleSendsSetPower', async () => {
    const bodies = captureCommands(light)
    const { client } = renderWithProviders(<DeviceCard device={light} />)
    client.setQueryData(['rooms'], rooms(light))

    await userEvent.click(screen.getByRole('switch', { name: 'Salon Lambası aç/kapa' }))

    await waitFor(() => expect(bodies).toEqual([{ action: 'SET_POWER', value: true }]))
  })

  it('thermostatPlusSendsTargetPlusHalf', async () => {
    const bodies = captureCommands(thermostat)
    renderWithProviders(<DeviceCard device={thermostat} />)

    await userEvent.click(screen.getByRole('button', { name: 'Sıcaklığı artır' }))

    await waitFor(() => expect(bodies).toEqual([{ action: 'SET_TARGET_TEMP', value: 22.5 }]))
  })

  it('thermostatPlusIsDisabledAtMaximum', () => {
    const hot = { ...thermostat, state: { mode: 'HEAT', targetTemp: 30 } } as Device
    renderWithProviders(<DeviceCard device={hot} />)
    expect(screen.getByRole('button', { name: 'Sıcaklığı artır' })).toBeDisabled()
  })

  it('thermostatShowsRoomTempAndHeatingStatus', () => {
    const heating = { ...thermostat, state: { mode: 'HEAT', targetTemp: 22 } } as Device
    const { unmount } = renderWithProviders(<DeviceCard device={heating} roomTemp={19.5} />)
    expect(screen.getByText('Oda 19,5 °C')).toBeInTheDocument()
    expect(screen.getByText('Isıtıyor')).toBeInTheDocument()

    const auto = { ...thermostat, state: { mode: 'AUTO', targetTemp: 22 } } as Device
    unmount()
    renderWithProviders(<DeviceCard device={auto} roomTemp={22.3} />)
    expect(screen.getByText('Beklemede')).toBeInTheDocument()
  })

  it('lockButtonSendsUnlockWhenLocked', async () => {
    const bodies = captureCommands(lock)
    renderWithProviders(<DeviceCard device={lock} />)

    await userEvent.click(screen.getByRole('button', { name: 'Kilidi aç' }))

    await waitFor(() => expect(bodies).toEqual([{ action: 'UNLOCK' }]))
  })

  it('showsServerErrorMessage', async () => {
    mockApi({
      'POST /devices/1/commands': () => jsonResponse(400, { detail: 'Parlaklık 0 ile 100 arasında olmalı' }),
    })
    renderWithProviders(<DeviceCard device={light} />)

    await userEvent.click(screen.getByRole('switch', { name: 'Salon Lambası aç/kapa' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Parlaklık 0 ile 100 arasında olmalı')
  })
})
