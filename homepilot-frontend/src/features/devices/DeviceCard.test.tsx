import { describe, expect, it } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DeviceCard } from './DeviceCard'
import { jsonResponse, mockApi, renderWithProviders } from '../../test/render'
import { fan, light, lock, oven, rooms, thermostat, vacuum, washer } from '../../test/fixtures'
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

  it('ovenCardShowsCurrentAndTargetTemp', async () => {
    const bodies = captureCommands(oven)
    renderWithProviders(<DeviceCard device={oven} />)
    expect(screen.getByText('Şu an 142 °C')).toBeInTheDocument()
    expect(screen.getByText('180 °C')).toBeInTheDocument()
    expect(screen.getByRole('progressbar', { name: 'Isınma' })).toHaveAttribute('aria-valuenow', '79')

    await userEvent.click(screen.getByRole('button', { name: 'Fırın sıcaklığını artır' }))
    await waitFor(() => expect(bodies).toEqual([{ action: 'SET_TARGET_TEMP', value: 205 }]))
  })

  it('washerStartSendsProgram', async () => {
    const bodies = captureCommands(washer)
    renderWithProviders(<DeviceCard device={washer} />)

    await userEvent.click(screen.getByRole('button', { name: 'Hızlı' }))
    await userEvent.click(screen.getByRole('button', { name: 'Başlat' }))
    await waitFor(() => expect(bodies).toEqual([{ action: 'START', value: 'HIZLI' }]))
  })

  it('runningWasherShowsRemainingAndLocksProgram', async () => {
    const running = { ...washer, state: { running: true, program: 'ECO', remainingMin: 72 } } as Device
    const bodies = captureCommands(running)
    renderWithProviders(<DeviceCard device={running} />)
    expect(screen.getByText('Kalan 1 sa 12 dk')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Hızlı' })).toBeDisabled()

    await userEvent.click(screen.getByRole('button', { name: 'Durdur' }))
    await waitFor(() => expect(bodies).toEqual([{ action: 'STOP' }]))
  })

  it('fanSpeedSendsSetSpeed', async () => {
    const bodies = captureCommands(fan)
    renderWithProviders(<DeviceCard device={fan} />)

    await userEvent.click(screen.getByRole('button', { name: '3' }))
    await waitFor(() => expect(bodies).toEqual([{ action: 'SET_SPEED', value: 3 }]))
  })

  it('vacuumButtonsFollowStatus', async () => {
    const bodies = captureCommands(vacuum)
    const { unmount, client } = renderWithProviders(<DeviceCard device={vacuum} />)
    client.setQueryData(['rooms'], rooms(vacuum))
    expect(screen.getByText('İstasyonda')).toBeInTheDocument()
    expect(screen.getByRole('progressbar', { name: 'Pil' })).toHaveAttribute('aria-valuenow', '100')
    await userEvent.click(screen.getByRole('button', { name: 'Temizle' }))
    await waitFor(() => expect(bodies).toEqual([{ action: 'START' }]))
    unmount()

    const cleaning = {
      ...vacuum,
      state: { status: 'CLEANING', battery: 80, roomId: 1, roomMin: 2 },
    } as Device
    const r = renderWithProviders(<DeviceCard device={cleaning} />)
    r.client.setQueryData(['rooms'], rooms(cleaning))
    expect(await screen.findByText('Temizliyor: Salon')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'İstasyona dön' })).toBeInTheDocument()
  })
})
