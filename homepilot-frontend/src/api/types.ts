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

export interface SceneCommand {
  type: 'DEVICE_COMMAND'
  deviceId: number
  action: CommandAction
  value?: boolean | number | string
}

export interface Scene {
  id: number
  name: string
  sortOrder: number
  actions: SceneCommand[]
}

export interface SceneRunResult {
  sceneId: number
  applied: Device[]
  failed: { deviceId: number; message: string }[]
}

export type NotifyLevel = 'INFO' | 'WARNING'

/** SSE automation.fired: kural çalıştı. message/level yalnızca bildirim aksiyonunda dolu. */
export interface AutomationFired {
  ruleId: number
  ruleName: string
  firedAt: string
  message: string | null
  level: NotifyLevel | null
}

export type CommandAction =
  'SET_POWER' | 'SET_BRIGHTNESS' | 'SET_MODE' | 'SET_TARGET_TEMP' | 'SET_POSITION' | 'LOCK' | 'UNLOCK'

export interface DeviceCommand {
  deviceId: number
  action: CommandAction
  value?: boolean | number | string
}
