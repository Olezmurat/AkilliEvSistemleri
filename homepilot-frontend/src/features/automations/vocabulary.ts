import type { CommandAction, DeviceType, JsonValue, ThermostatMode, WasherProgram } from '../../api/types'
import { OVEN_MAX, OVEN_MIN, PROGRAM_LABELS } from '../devices/appliances'

export const MODE_LABELS: Record<ThermostatMode, string> = {
  OFF: 'Kapalı',
  HEAT: 'Isıtma',
  COOL: 'Soğutma',
  AUTO: 'Otomatik',
}

export interface CommandOption {
  key: string
  label: string
  action: CommandAction
  value?: JsonValue
  /** Sayısal değer isteyen komutlar (parlaklık, sıcaklık, konum) */
  numeric?: { min: number; max: number; step: number; initial: number }
}

const power = (): CommandOption[] => [
  { key: 'SET_POWER:true', label: 'Aç', action: 'SET_POWER', value: true },
  { key: 'SET_POWER:false', label: 'Kapat', action: 'SET_POWER', value: false },
]

/** Cihaz tipine göre otomasyonda seçilebilecek komutlar. */
export function commandOptions(type: DeviceType | undefined): CommandOption[] {
  switch (type) {
    case 'LIGHT':
      return [
        ...power(),
        {
          key: 'SET_BRIGHTNESS',
          label: 'Parlaklık',
          action: 'SET_BRIGHTNESS',
          numeric: { min: 0, max: 100, step: 1, initial: 50 },
        },
      ]
    case 'PLUG':
      return power()
    case 'THERMOSTAT':
      return [
        ...(Object.keys(MODE_LABELS) as ThermostatMode[]).map((m) => ({
          key: `SET_MODE:${m}`,
          label: `Mod: ${MODE_LABELS[m]}`,
          action: 'SET_MODE' as const,
          value: m,
        })),
        {
          key: 'SET_TARGET_TEMP',
          label: 'Hedef sıcaklık',
          action: 'SET_TARGET_TEMP',
          numeric: { min: 16, max: 30, step: 0.5, initial: 22 },
        },
      ]
    case 'CURTAIN':
      return [
        {
          key: 'SET_POSITION',
          label: 'Konum',
          action: 'SET_POSITION',
          numeric: { min: 0, max: 100, step: 1, initial: 100 },
        },
      ]
    case 'LOCK':
      return [
        { key: 'LOCK', label: 'Kilitle', action: 'LOCK' },
        { key: 'UNLOCK', label: 'Kilidi aç', action: 'UNLOCK' },
      ]
    case 'OVEN':
      return [
        ...power(),
        {
          key: 'SET_TARGET_TEMP',
          label: 'Hedef sıcaklık',
          action: 'SET_TARGET_TEMP',
          numeric: { min: OVEN_MIN, max: OVEN_MAX, step: 5, initial: 180 },
        },
      ]
    case 'FAN':
      return [
        ...power(),
        {
          key: 'SET_SPEED',
          label: 'Hız',
          action: 'SET_SPEED',
          numeric: { min: 1, max: 3, step: 1, initial: 2 },
        },
      ]
    case 'WASHER':
      return [
        ...(Object.keys(PROGRAM_LABELS) as WasherProgram[]).map((p) => ({
          key: `START:${p}`,
          label: `Başlat: ${PROGRAM_LABELS[p]}`,
          action: 'START' as const,
          value: p,
        })),
        { key: 'STOP', label: 'Durdur', action: 'STOP' },
      ]
    case 'VACUUM':
      return [
        { key: 'START', label: 'Temizle', action: 'START' },
        { key: 'DOCK', label: 'İstasyona dön', action: 'DOCK' },
      ]
    default:
      return []
  }
}

/** Kayıtlı bir komutun seçenek anahtarı (sayısal komutlarda değer anahtara girmez). */
export function commandKey(action: CommandAction, value: JsonValue | undefined): string {
  if (action === 'SET_POWER' || action === 'SET_MODE') return `${action}:${String(value)}`
  if (action === 'START' && typeof value === 'string') return `START:${value}`
  return action
}

export interface StateOption {
  key: string
  field: string
  value: JsonValue
  /** seçicide görünen ("açık") */
  label: string
  /** tetikleyici cümlesi ("açılınca") */
  when: string
  /** koşul cümlesi ("açıkken") */
  while: string
}

/** Cihaz tipine göre tetikleyici/koşulda kullanılabilecek durumlar. */
export function stateOptions(type: DeviceType | undefined): StateOption[] {
  const opt = (
    field: string,
    value: JsonValue,
    label: string,
    when: string,
    whileText: string,
  ): StateOption => ({
    key: `${field}=${JSON.stringify(value)}`,
    field,
    value,
    label,
    when,
    while: whileText,
  })
  switch (type) {
    case 'LIGHT':
    case 'PLUG':
    case 'OVEN':
    case 'FAN':
      return [
        opt('on', true, 'açık', 'açılınca', 'açıkken'),
        opt('on', false, 'kapalı', 'kapanınca', 'kapalıyken'),
      ]
    case 'LOCK':
      return [
        opt('locked', true, 'kilitli', 'kilitlenince', 'kilitliyken'),
        opt('locked', false, 'kilidi açık', 'kilidi açılınca', 'kilidi açıkken'),
      ]
    case 'THERMOSTAT':
      return (Object.keys(MODE_LABELS) as ThermostatMode[]).map((m) =>
        opt(
          'mode',
          m,
          `mod: ${MODE_LABELS[m]}`,
          `modu ${MODE_LABELS[m]} olunca`,
          `modu ${MODE_LABELS[m]} iken`,
        ),
      )
    case 'CURTAIN':
      return [
        opt('position', 0, 'kapalı', 'kapanınca', 'kapalıyken'),
        opt('position', 100, 'tamamen açık', 'tamamen açılınca', 'tamamen açıkken'),
      ]
    default:
      return []
  }
}

export function findState(
  type: DeviceType | undefined,
  field: string,
  value: JsonValue,
): StateOption | undefined {
  return stateOptions(type).find((o) => o.field === field && o.value === value)
}

export const DAYS = [
  ['MONDAY', 'Pzt'],
  ['TUESDAY', 'Sal'],
  ['WEDNESDAY', 'Çar'],
  ['THURSDAY', 'Per'],
  ['FRIDAY', 'Cum'],
  ['SATURDAY', 'Cmt'],
  ['SUNDAY', 'Paz'],
] as const
