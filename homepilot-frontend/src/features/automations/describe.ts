import type { Condition, Device, Rule, RuleAction, Scene, Sensor, Trigger } from '../../api/types'
import { DAYS, findState, MODE_LABELS } from './vocabulary'
import { PROGRAM_LABELS } from '../devices/appliances'

export interface DescribeContext {
  sensors: Sensor[]
  devices: Device[]
  scenes: Scene[]
}

const num = (v: number) => v.toLocaleString('tr-TR', { maximumFractionDigits: 1 })

function sensorValue(ctx: DescribeContext, sensorId: number, value: number) {
  const sensor = ctx.sensors.find((s) => s.id === sensorId)
  const unit = sensor?.unit ? ` ${sensor.unit}` : ''
  return { name: sensor?.name ?? `Sensör #${sensorId}`, value: `${num(value)}${unit}` }
}

function device(ctx: DescribeContext, id: number) {
  const d = ctx.devices.find((x) => x.id === id)
  return { name: d?.name ?? `Cihaz #${id}`, type: d?.type }
}

function describeTrigger(t: Trigger, ctx: DescribeContext): string {
  switch (t.type) {
    case 'SENSOR_THRESHOLD': {
      const s = sensorValue(ctx, t.sensorId, t.value)
      return `${s.name} ${s.value} ${t.op === 'GT' ? 'üstüne çıkınca' : 'altına inince'}`
    }
    case 'DEVICE_STATE': {
      const d = device(ctx, t.deviceId)
      const state = findState(d.type, t.field, t.value)
      return `${d.name} ${state?.when ?? `${t.field} = ${String(t.value)} olunca`}`
    }
    case 'TIME': {
      const days = t.days?.length
        ? DAYS.filter(([d]) => t.days!.includes(d))
            .map(([, label]) => label)
            .join(', ')
        : 'her gün'
      return `Saat ${t.at} (${days})`
    }
  }
}

function describeCondition(c: Condition, ctx: DescribeContext): string {
  switch (c.type) {
    case 'TIME_RANGE':
      return `${c.from}–${c.to} arası`
    case 'DEVICE_STATE': {
      const d = device(ctx, c.deviceId)
      const state = findState(d.type, c.field, c.value)
      return `${d.name} ${state?.while ?? `${c.field} = ${String(c.value)} iken`}`
    }
    case 'SENSOR_COMPARE': {
      const s = sensorValue(ctx, c.sensorId, c.value)
      return `${s.name} ${s.value} ${c.op === 'GT' ? 'üstündeyken' : 'altındayken'}`
    }
  }
}

export function describeCommand(action: string, value: unknown): string {
  switch (action) {
    case 'SET_POWER':
      return value ? 'Aç' : 'Kapat'
    case 'SET_BRIGHTNESS':
      return `Parlaklık %${String(value)}`
    case 'SET_MODE':
      return MODE_LABELS[value as keyof typeof MODE_LABELS] ?? String(value)
    case 'SET_TARGET_TEMP':
      return `Hedef ${num(Number(value))} °C`
    case 'SET_POSITION':
      return `Konum %${String(value)}`
    case 'LOCK':
      return 'Kilitle'
    case 'UNLOCK':
      return 'Kilidi aç'
    case 'SET_SPEED':
      return `Hız ${String(value)}`
    case 'START': {
      const program = PROGRAM_LABELS[value as keyof typeof PROGRAM_LABELS]
      return program ? `Başlat: ${program}` : 'Başlat'
    }
    case 'STOP':
      return 'Durdur'
    case 'DOCK':
      return 'İstasyona dön'
    // Simülasyonun olay kaydına yazdıkları
    case 'FINISHED':
      return 'Program bitti'
    case 'CLEANING':
      return 'Temizliğe başladı'
    case 'RETURNING':
      return 'İstasyona dönüyor'
    case 'DOCKED':
      return 'İstasyona döndü'
    default:
      return action
  }
}

function describeAction(a: RuleAction, ctx: DescribeContext): string {
  switch (a.type) {
    case 'DEVICE_COMMAND':
      return `${device(ctx, a.deviceId).name}: ${describeCommand(a.action, a.value)}`
    case 'RUN_SCENE':
      return `‘${ctx.scenes.find((s) => s.id === a.sceneId)?.name ?? `Sahne #${a.sceneId}`}’ sahnesi`
    case 'NOTIFY':
      return 'bildirim'
  }
}

/** Kuralı tek satırlık Türkçe cümleye çevirir: "tetikleyici, koşullar → aksiyonlar". */
export function describeRule(
  rule: Pick<Rule, 'trigger' | 'conditions' | 'actions'>,
  ctx: DescribeContext,
): string {
  const when = [describeTrigger(rule.trigger, ctx), ...rule.conditions.map((c) => describeCondition(c, ctx))]
  return `${when.join(', ')} → ${rule.actions.map((a) => describeAction(a, ctx)).join('; ')}`
}
