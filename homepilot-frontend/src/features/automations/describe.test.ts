import { describe, expect, it } from 'vitest'
import { describeCommand, describeRule } from './describe'
import { light, lock, outdoor, salonTemp, thermostat } from '../../test/fixtures'
import type { Rule, Scene } from '../../api/types'

const scenes: Scene[] = [{ id: 1, name: 'Eve geldim', sortOrder: 1, actions: [] }]
const ctx = { sensors: [salonTemp, outdoor], devices: [light, thermostat, lock], scenes }

const base = { id: 1, name: 'x', enabled: true, cooldownSeconds: 0, lastFiredAt: null }

describe('describeRule', () => {
  it('describesThresholdRule', () => {
    const rule: Rule = {
      ...base,
      trigger: { type: 'SENSOR_THRESHOLD', sensorId: 1, op: 'GT', value: 26 },
      conditions: [{ type: 'TIME_RANGE', from: '08:00', to: '23:00' }],
      actions: [
        { type: 'DEVICE_COMMAND', deviceId: 2, action: 'SET_MODE', value: 'COOL' },
        { type: 'NOTIFY', message: 'Sıcak', level: 'INFO' },
      ],
    }
    expect(describeRule(rule, ctx)).toBe(
      'Salon Sıcaklığı 26 °C üstüne çıkınca, 08:00–23:00 arası → Salon Kliması: Soğutma; bildirim',
    )
  })

  it('describesTimeRuleWithDays', () => {
    const rule: Rule = {
      ...base,
      trigger: { type: 'TIME', at: '07:30', days: ['MONDAY', 'FRIDAY'] },
      conditions: [{ type: 'DEVICE_STATE', deviceId: 12, field: 'locked', value: true }],
      actions: [{ type: 'RUN_SCENE', sceneId: 1 }],
    }
    expect(describeRule(rule, ctx)).toBe(
      'Saat 07:30 (Pzt, Cum), Giriş Kapısı Kilidi kilitliyken → ‘Eve geldim’ sahnesi',
    )
  })

  it('describesDeviceTriggersAndCommands', () => {
    const rule: Rule = {
      ...base,
      trigger: { type: 'DEVICE_STATE', deviceId: 1, field: 'on', value: true },
      conditions: [{ type: 'SENSOR_COMPARE', sensorId: 15, op: 'LT', value: 5.5 }],
      actions: [
        { type: 'DEVICE_COMMAND', deviceId: 12, action: 'LOCK' },
        { type: 'DEVICE_COMMAND', deviceId: 1, action: 'SET_BRIGHTNESS', value: 40 },
        { type: 'DEVICE_COMMAND', deviceId: 2, action: 'SET_TARGET_TEMP', value: 22.5 },
      ],
    }
    expect(describeRule(rule, ctx)).toBe(
      'Salon Lambası açılınca, Dış Sıcaklık 5,5 °C altındayken → Giriş Kapısı Kilidi: Kilitle; Salon Lambası: Parlaklık %40; Salon Kliması: Hedef 22,5 °C',
    )
  })

  it('namesUnknownReferences', () => {
    const rule: Rule = {
      ...base,
      trigger: { type: 'SENSOR_THRESHOLD', sensorId: 99, op: 'LT', value: 1 },
      conditions: [],
      actions: [{ type: 'DEVICE_COMMAND', deviceId: 98, action: 'SET_POWER', value: false }],
    }
    expect(describeRule(rule, ctx)).toBe('Sensör #99 1 altına inince → Cihaz #98: Kapat')
  })

  it('describesNewCommands', () => {
    expect(describeCommand('SET_SPEED', 3)).toBe('Hız 3')
    expect(describeCommand('START', 'ECO')).toBe('Başlat: Eko')
    expect(describeCommand('START', undefined)).toBe('Başlat')
    expect(describeCommand('STOP', undefined)).toBe('Durdur')
    expect(describeCommand('DOCK', undefined)).toBe('İstasyona dön')
    expect(describeCommand('FINISHED', null)).toBe('Program bitti')
    expect(describeCommand('CLEANING', null)).toBe('Temizliğe başladı')
    expect(describeCommand('DOCKED', null)).toBe('İstasyona döndü')
  })
})
