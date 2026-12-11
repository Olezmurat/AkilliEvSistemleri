export type Role = 'OWNER' | 'MEMBER'

export interface Me {
  id: number
  username: string
  displayName: string
  role: Role
}

export type DeviceType = 'LIGHT' | 'THERMOSTAT' | 'CURTAIN' | 'PLUG' | 'LOCK'
export type ThermostatMode = 'OFF' | 'HEAT' | 'COOL' | 'AUTO'

export interface LightState {
  on: boolean
  brightness: number
}
export interface ThermostatState {
  mode: ThermostatMode
  targetTemp: number
}
export interface CurtainState {
  position: number
}
export interface PlugState {
  on: boolean
  powerW: number
  nominalW: number
}
export interface LockState {
  locked: boolean
}

interface DeviceBase {
  id: number
  roomId: number
  name: string
  version: number
  updatedAt: string
}

export type Device =
  | (DeviceBase & { type: 'LIGHT'; state: LightState })
  | (DeviceBase & { type: 'THERMOSTAT'; state: ThermostatState })
  | (DeviceBase & { type: 'CURTAIN'; state: CurtainState })
  | (DeviceBase & { type: 'PLUG'; state: PlugState })
  | (DeviceBase & { type: 'LOCK'; state: LockState })

export type SensorType = 'TEMPERATURE' | 'HUMIDITY' | 'MOTION' | 'CONTACT' | 'ENERGY'

export interface Sensor {
  id: number
  /** null: tüm eve ait (dış sıcaklık, toplam güç) */
  roomId: number | null
  name: string
  type: SensorType
  unit: string
  value: number
  updatedAt: string
}

export interface SimulationStatus {
  simTime: string
  speed: number
  paused: boolean
}

export interface Room {
  id: number
  name: string
  sortOrder: number
  devices: Device[]
  sensors: Sensor[]
}

export type CommandAction =
  'SET_POWER' | 'SET_BRIGHTNESS' | 'SET_MODE' | 'SET_TARGET_TEMP' | 'SET_POSITION' | 'LOCK' | 'UNLOCK'

export interface DeviceCommand {
  deviceId: number
  action: CommandAction
  value?: boolean | number | string
}
