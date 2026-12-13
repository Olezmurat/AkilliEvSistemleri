import type { Device, Room, Sensor } from '../api/types'

export const light: Device = {
  id: 1,
  roomId: 1,
  name: 'Salon Lambası',
  type: 'LIGHT',
  state: { on: false, brightness: 80 },
  version: 3,
  updatedAt: '2026-12-11T00:00:00Z',
}

export const thermostat: Device = {
  id: 2,
  roomId: 1,
  name: 'Salon Kliması',
  type: 'THERMOSTAT',
  state: { mode: 'COOL', targetTemp: 22 },
  version: 0,
  updatedAt: '2026-12-11T00:00:00Z',
}

export const lock: Device = {
  id: 12,
  roomId: 5,
  name: 'Giriş Kapısı Kilidi',
  type: 'LOCK',
  state: { locked: true },
  version: 0,
  updatedAt: '2026-12-11T00:00:00Z',
}

const T = '2026-12-11T00:00:00Z'
export const oven: Device = {
  id: 17,
  roomId: 2,
  name: 'Fırın',
  type: 'OVEN',
  state: { on: true, targetTemp: 180, currentTemp: 142 },
  version: 0,
  updatedAt: T,
}
export const washer: Device = {
  id: 18,
  roomId: 4,
  name: 'Çamaşır Makinesi',
  type: 'WASHER',
  state: { running: false, program: 'NORMAL', remainingMin: 0 },
  version: 0,
  updatedAt: T,
}
export const fan: Device = {
  id: 19,
  roomId: 1,
  name: 'Tavan Vantilatörü',
  type: 'FAN',
  state: { on: true, speed: 2 },
  version: 0,
  updatedAt: T,
}
export const vacuum: Device = {
  id: 20,
  roomId: 1,
  name: 'Robot Süpürge',
  type: 'VACUUM',
  state: { status: 'DOCKED', battery: 100, roomId: null, roomMin: 0 },
  version: 0,
  updatedAt: T,
}

export function rooms(...devices: Device[]): Room[] {
  return [{ id: 1, name: 'Salon', sortOrder: 1, devices, sensors: [] }]
}

const at = '2026-12-11T10:00:00Z'
const sensor = (
  id: number,
  roomId: number | null,
  name: string,
  type: Sensor['type'],
  unit: string,
  value: number,
): Sensor => ({ id, roomId, name, type, unit, value, updatedAt: at })

export const salonTemp = sensor(1, 1, 'Salon Sıcaklığı', 'TEMPERATURE', '°C', 21.5)
export const salonHumidity = sensor(2, 1, 'Salon Nemi', 'HUMIDITY', '%', 45)
export const salonMotion = sensor(3, 1, 'Salon Hareket', 'MOTION', '', 1)
export const salonWindow = sensor(4, 1, 'Salon Penceresi', 'CONTACT', '', 1)
export const entranceDoor = sensor(14, 5, 'Giriş Kapısı', 'CONTACT', '', 1)
export const outdoor = sensor(15, null, 'Dış Sıcaklık', 'TEMPERATURE', '°C', 8)
export const totalPower = sensor(16, null, 'Toplam Güç', 'ENERGY', 'W', 1280)
export const gasDetector = sensor(22, 2, 'Gaz Dedektörü', 'GAS', '', 1)
export const waterLeak = sensor(24, 4, 'Su Kaçak Sensörü', 'WATER_LEAK', '', 0)
