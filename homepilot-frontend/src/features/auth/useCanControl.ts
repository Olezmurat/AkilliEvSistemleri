import type { Device, Me } from '../../api/types'
import { useMe } from './useMe'

/** Çocuk hesabı yalnızca kendi odasındaki cihazları kullanır; diğer roller her cihazı. */
export function canControl(me: Me | null | undefined, device: Pick<Device, 'roomId'>): boolean {
  if (!me || me.role !== 'CHILD') return true
  return me.roomId != null && me.roomId === device.roomId
}

export function useCanControl(device: Pick<Device, 'roomId'>): boolean {
  const { data: me } = useMe()
  return canControl(me, device)
}
