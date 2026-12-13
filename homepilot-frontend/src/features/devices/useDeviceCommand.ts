import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../../api/client'
import type { Device, DeviceCommand, Room, ThermostatMode } from '../../api/types'
import { replaceDevice, ROOMS_KEY } from './useRooms'

/** Komutun beklenen etkisini sunucu yanıtı gelmeden önce uygular (iyimser güncelleme). */
export function optimisticState(device: Device, cmd: DeviceCommand): Device {
  const v = cmd.value
  switch (device.type) {
    case 'LIGHT':
      if (cmd.action === 'SET_POWER') return { ...device, state: { ...device.state, on: Boolean(v) } }
      if (cmd.action === 'SET_BRIGHTNESS')
        return { ...device, state: { ...device.state, brightness: Number(v) } }
      return device
    case 'THERMOSTAT':
      if (cmd.action === 'SET_MODE')
        return { ...device, state: { ...device.state, mode: v as ThermostatMode } }
      if (cmd.action === 'SET_TARGET_TEMP')
        return { ...device, state: { ...device.state, targetTemp: Number(v) } }
      return device
    case 'CURTAIN':
      return cmd.action === 'SET_POSITION' ? { ...device, state: { position: Number(v) } } : device
    case 'PLUG':
      if (cmd.action !== 'SET_POWER') return device
      return { ...device, state: { ...device.state, on: Boolean(v), powerW: v ? device.state.nominalW : 0 } }
    case 'LOCK':
      if (cmd.action === 'LOCK') return { ...device, state: { locked: true } }
      if (cmd.action === 'UNLOCK') return { ...device, state: { locked: false } }
      return device
    case 'OVEN':
      if (cmd.action === 'SET_POWER') return { ...device, state: { ...device.state, on: Boolean(v) } }
      if (cmd.action === 'SET_TARGET_TEMP')
        return { ...device, state: { ...device.state, targetTemp: Number(v) } }
      return device
    case 'FAN':
      if (cmd.action === 'SET_POWER') return { ...device, state: { ...device.state, on: Boolean(v) } }
      if (cmd.action === 'SET_SPEED') return { ...device, state: { ...device.state, speed: Number(v) } }
      return device
    // Makine ve süpürgenin süresi/rotası sunucuda hesaplanır: yanıt gelene kadar durum aynı kalır.
    case 'WASHER':
    case 'VACUUM':
      return device
  }
}

function findDevice(rooms: Room[] | undefined, id: number): Device | undefined {
  return rooms?.flatMap((r) => r.devices).find((d) => d.id === id)
}

export function useDeviceCommand() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ deviceId, action, value }: DeviceCommand) =>
      api<Device>(`/devices/${deviceId}/commands`, {
        method: 'POST',
        body: JSON.stringify(value === undefined ? { action } : { action, value }),
      }),
    onMutate: async (cmd) => {
      await queryClient.cancelQueries({ queryKey: ROOMS_KEY })
      const previous = queryClient.getQueryData<Room[]>(ROOMS_KEY)
      const current = findDevice(previous, cmd.deviceId)
      if (current) {
        queryClient.setQueryData<Room[]>(ROOMS_KEY, (rooms) =>
          replaceDevice(rooms, optimisticState(current, cmd), 0),
        )
      }
      return { previous }
    },
    onError: (_error, _cmd, context) => {
      if (context?.previous) {
        queryClient.setQueryData(ROOMS_KEY, context.previous)
      }
    },
    onSuccess: (device) => {
      queryClient.setQueryData<Room[]>(ROOMS_KEY, (rooms) => replaceDevice(rooms, device, 0))
    },
  })
}
