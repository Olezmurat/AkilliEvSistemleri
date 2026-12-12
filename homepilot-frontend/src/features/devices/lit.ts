import type { Device } from '../../api/types'
import { hvacStatus } from './hvac'

/**
 * "Işık yanıyor": cihaz şu an enerji harcıyor mu (lamba/priz açık, klima çalışıyor).
 * Perde ve kilit hiç yanmaz; açık bir kapı "aydınlık" görünmemeli.
 */
export function isLit(device: Device, roomTemp?: number): boolean {
  switch (device.type) {
    case 'LIGHT':
    case 'PLUG':
      return device.state.on
    case 'THERMOSTAT': {
      const { mode, targetTemp } = device.state
      if (roomTemp === undefined) return mode !== 'OFF'
      const status = hvacStatus(roomTemp, mode, targetTemp)
      return status === 'Isıtıyor' || status === 'Soğutuyor'
    }
    case 'CURTAIN':
    case 'LOCK':
      return false
  }
}
