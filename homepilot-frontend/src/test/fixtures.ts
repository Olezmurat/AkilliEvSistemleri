import type { Device, Room } from '../api/types'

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

export function rooms(...devices: Device[]): Room[] {
  return [{ id: 1, name: 'Salon', sortOrder: 1, devices }]
}
