/** CHILD: yalnızca kendi odasındaki cihazları kullanır */
export type Role = 'OWNER' | 'MEMBER' | 'CHILD'

export interface Me {
  id: number
  username: string
  displayName: string
  role: Role
  /** Yalnızca çocuk hesabında: kullanabileceği oda */
  roomId?: number | null
}

export type DeviceType =
  'LIGHT' | 'THERMOSTAT' | 'CURTAIN' | 'PLUG' | 'LOCK' | 'OVEN' | 'WASHER' | 'FAN' | 'VACUUM'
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
export interface OvenState {
  on: boolean
  targetTemp: number
  currentTemp: number
}
export type WasherProgram = 'ECO' | 'NORMAL' | 'HIZLI' | 'YOGUN'
export interface WasherState {
  running: boolean
  program: WasherProgram
  remainingMin: number
}
export interface FanState {
  on: boolean
  speed: number
}
export type VacuumStatus = 'DOCKED' | 'CLEANING' | 'RETURNING'
export interface VacuumState {
  status: VacuumStatus
  battery: number
  /** temizlediği oda; istasyondayken null */
  roomId: number | null
  roomMin: number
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
  | (DeviceBase & { type: 'OVEN'; state: OvenState })
  | (DeviceBase & { type: 'WASHER'; state: WasherState })
  | (DeviceBase & { type: 'FAN'; state: FanState })
  | (DeviceBase & { type: 'VACUUM'; state: VacuumState })

export type SensorType =
  'TEMPERATURE' | 'HUMIDITY' | 'MOTION' | 'CONTACT' | 'ENERGY' | 'SMOKE' | 'GAS' | 'WATER_LEAK' | 'SOLAR' | 'BATTERY'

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

export type OutdoorProfile = 'KIS' | 'BAHAR' | 'YAZ' | 'SONBAHAR'

export interface SimulationStatus {
  simTime: string
  speed: number
  paused: boolean
  outdoorProfile: OutdoorProfile
}

export type SimulationSettings = Pick<SimulationStatus, 'speed' | 'paused' | 'outdoorProfile'>

export interface User {
  id: number
  username: string
  displayName: string
  role: Role
  enabled: boolean
  createdAt: string
  roomId: number | null
  /** "Şifremi unuttum" isteğinin zamanı; yeni şifre verilince null */
  resetRequestedAt: string | null
}

export interface UserCreate {
  username: string
  displayName: string
  password: string
  role: Role
  roomId?: number | null
}

/** password null: değişmez */
export interface UserUpdate {
  displayName: string
  role: Role
  enabled: boolean
  password: string | null
  roomId?: number | null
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
  | 'SET_POWER'
  | 'SET_BRIGHTNESS'
  | 'SET_MODE'
  | 'SET_TARGET_TEMP'
  | 'SET_POSITION'
  | 'LOCK'
  | 'UNLOCK'
  | 'SET_SPEED'
  | 'START'
  | 'STOP'
  | 'DOCK'

export interface DeviceCommand {
  deviceId: number
  action: CommandAction
  value?: boolean | number | string
}

export type Op = 'GT' | 'LT'
export type DayOfWeek = 'MONDAY' | 'TUESDAY' | 'WEDNESDAY' | 'THURSDAY' | 'FRIDAY' | 'SATURDAY' | 'SUNDAY'
export type JsonValue = boolean | number | string

export type Trigger =
  | { type: 'SENSOR_THRESHOLD'; sensorId: number; op: Op; value: number }
  | { type: 'DEVICE_STATE'; deviceId: number; field: string; value: JsonValue }
  | { type: 'TIME'; at: string; days?: DayOfWeek[] | null }

export type Condition =
  | { type: 'TIME_RANGE'; from: string; to: string }
  | { type: 'DEVICE_STATE'; deviceId: number; field: string; value: JsonValue }
  | { type: 'SENSOR_COMPARE'; sensorId: number; op: Op; value: number }

export type RuleAction =
  | SceneCommand
  | { type: 'RUN_SCENE'; sceneId: number }
  | { type: 'NOTIFY'; message: string; level: NotifyLevel }

export interface RuleInput {
  name: string
  enabled: boolean
  trigger: Trigger
  conditions: Condition[]
  actions: RuleAction[]
  cooldownSeconds: number
}

export interface Rule extends RuleInput {
  id: number
  /** simüle zaman */
  lastFiredAt: string | null
}

export type ActorType = 'USER' | 'AUTOMATION' | 'SCENE' | 'SIMULATION'

export interface EventDto {
  id: number
  deviceId: number
  deviceName: string
  roomName: string
  actorType: ActorType
  actorId: number | null
  actorName: string | null
  action: string
  payload: unknown
  createdAt: string
}

export interface EventPage {
  items: EventDto[]
  nextBefore: number | null
}

/** Bu cihaza hangi bildirimlerin geleceği: yalnızca uyarılar ya da hepsi. */
export type PushLevel = 'WARNING' | 'ALL'

export interface PushConfig {
  enabled: boolean
  publicKey: string | null
}

export interface PushSubscriptionInfo {
  endpoint: string
  level: PushLevel
}


