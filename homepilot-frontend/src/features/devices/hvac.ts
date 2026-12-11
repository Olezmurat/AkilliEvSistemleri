import type { ThermostatMode } from '../../api/types'

export type HvacStatus = 'Isıtıyor' | 'Soğutuyor' | 'Beklemede'

const AUTO_DEADBAND = 0.5

/** Sunucudaki RoomClimateModel.isHvacActive kuralının aynısı; mod kapalıysa null. */
export function hvacStatus(roomTemp: number, mode: ThermostatMode, target: number): HvacStatus | null {
  switch (mode) {
    case 'OFF':
      return null
    case 'HEAT':
      return roomTemp < target ? 'Isıtıyor' : 'Beklemede'
    case 'COOL':
      return roomTemp > target ? 'Soğutuyor' : 'Beklemede'
    case 'AUTO':
      if (roomTemp < target - AUTO_DEADBAND) return 'Isıtıyor'
      if (roomTemp > target + AUTO_DEADBAND) return 'Soğutuyor'
      return 'Beklemede'
  }
}
