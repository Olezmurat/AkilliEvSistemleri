import { useQuery } from '@tanstack/react-query'
import { api } from '../../api/client'
import type { Room, Sensor } from '../../api/types'

export const SENSORS_KEY = ['sensors'] as const

export function useSensors() {
  return useQuery({ queryKey: SENSORS_KEY, queryFn: () => api<Sensor[]>('/sensors') })
}

/** Gelen değer önbellektekinden eski değilse (updatedAt) onu yerleştirir. */
function newer(current: Sensor, incoming: Sensor): Sensor {
  return incoming.id === current.id && incoming.updatedAt >= current.updatedAt ? incoming : current
}

export function replaceSensor(sensors: Sensor[] | undefined, sensor: Sensor): Sensor[] | undefined {
  return sensors?.map((s) => newer(s, sensor))
}

export function replaceSensorInRooms(rooms: Room[] | undefined, sensor: Sensor): Room[] | undefined {
  if (!rooms || sensor.roomId === null) return rooms
  return rooms.map((room) =>
    room.id === sensor.roomId ? { ...room, sensors: room.sensors.map((s) => newer(s, sensor)) } : room,
  )
}

export function formatNumber(value: number, fractionDigits: number): string {
  return value.toLocaleString('tr-TR', {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  })
}
