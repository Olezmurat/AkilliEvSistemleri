import type { Device } from '../../api/types'
import { hvacStatus } from '../devices/hvac'

/**
 * Cihazın şu anki gücü, watt. Sunucudaki EnergyModel.totalWatts'ın cihaz başına aynısı: lamba en fazla
 * 10 W (parlaklıkla orantılı), priz kendi gücü, klima çalışırken 1200 W, açık ama beklemedeyken 50 W.
 */
export function devicePowerW(device: Device, roomTemp?: number): number {
  switch (device.type) {
    case 'LIGHT':
      return device.state.on ? (10 * device.state.brightness) / 100 : 0
    case 'PLUG':
      return device.state.on ? device.state.nominalW : 0
    case 'THERMOSTAT': {
      const { mode, targetTemp } = device.state
      if (mode === 'OFF') return 0
      if (roomTemp === undefined) return 50
      const status = hvacStatus(roomTemp, mode, targetTemp)
      return status === 'Isıtıyor' || status === 'Soğutuyor' ? 1200 : 50
    }
    case 'CURTAIN':
    case 'LOCK':
      return 0
  }
}

const COLD = [56, 189, 248] // sky-400
const MID = [229, 229, 231] // nötr
const HOT = [249, 115, 22] // orange-500

/** Sıcaklık haritası: 16 °C ve altı mavi, 21 °C nötr, 26 °C ve üstü turuncu. */
export function heatColor(temp: number): string {
  const mix = (a: number[], b: number[], k: number) => a.map((v, i) => Math.round(v + (b[i] - v) * k))
  const rgb =
    temp <= 21
      ? mix(COLD, MID, Math.min(1, Math.max(0, (temp - 16) / 5)))
      : mix(MID, HOT, Math.min(1, (temp - 21) / 5))
  return `#${rgb.map((v) => v.toString(16).padStart(2, '0')).join('')}`
}

export type ViewMode = 'normal' | 'heat' | 'energy'
