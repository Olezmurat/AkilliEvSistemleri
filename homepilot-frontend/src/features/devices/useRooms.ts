import { useQuery } from '@tanstack/react-query'
import { api } from '../../api/client'
import type { Device, Room } from '../../api/types'

export const ROOMS_KEY = ['rooms'] as const

export function useRooms() {
  return useQuery({ queryKey: ROOMS_KEY, queryFn: () => api<Room[]>('/rooms') })
}

/**
 * Önbellekteki odalarda bir cihazı değiştirir. Eski bir sürüm (geç gelen yanıt/olay) yenisinin
 * üzerine yazılmaz: {@code minVersionGap} 1 ise yalnızca daha yeni, 0 ise eşit veya yeni sürüm kabul edilir.
 */
export function replaceDevice(
  rooms: Room[] | undefined,
  device: Device,
  minVersionGap: 0 | 1,
): Room[] | undefined {
  if (!rooms) return rooms
  return rooms.map((room) => ({
    ...room,
    devices: room.devices.map((d) =>
      d.id === device.id && device.version - d.version >= minVersionGap ? device : d,
    ),
  }))
}
