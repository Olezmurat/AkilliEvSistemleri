import type { Device, DeviceCommand } from '../../api/types'
import { batteryText, formatMinutes, isMower, PROGRAM_LABELS, vacuumLabels } from '../devices/appliances'

/** 3D evde cihaza tıklanınca gönderilecek tek komut: aç/kapat, perde aç/kapat, kilitle/aç. */
export function quickAction(device: Device): DeviceCommand {
  const deviceId = device.id
  switch (device.type) {
    case 'LIGHT':
    case 'PLUG':
    case 'OVEN':
    case 'FAN':
      return { deviceId, action: 'SET_POWER', value: !device.state.on }
    case 'WASHER':
      return device.state.running
        ? { deviceId, action: 'STOP' }
        : { deviceId, action: 'START', value: device.state.program }
    case 'VACUUM':
      return { deviceId, action: device.state.status === 'DOCKED' ? 'START' : 'DOCK' }
    case 'THERMOSTAT':
      return { deviceId, action: 'SET_MODE', value: device.state.mode === 'OFF' ? 'AUTO' : 'OFF' }
    case 'CURTAIN':
      return { deviceId, action: 'SET_POSITION', value: device.state.position >= 50 ? 0 : 100 }
    case 'LOCK':
      return { deviceId, action: device.state.locked ? 'UNLOCK' : 'LOCK' }
  }
}

/** İmleç cihazın üstündeyken gösterilen kısa durum ve tıklama ipucu. */
export function describeQuick(device: Device): { status: string; hint: string } {
  switch (device.type) {
    case 'LIGHT':
      return device.state.on
        ? { status: `Açık · %${device.state.brightness}`, hint: 'Kapatmak için tıkla' }
        : { status: 'Kapalı', hint: 'Açmak için tıkla' }
    case 'PLUG':
      return device.state.on
        ? { status: `Açık · ${Math.round(device.state.powerW)} W`, hint: 'Kapatmak için tıkla' }
        : { status: 'Kapalı', hint: 'Açmak için tıkla' }
    case 'THERMOSTAT':
      return device.state.mode === 'OFF'
        ? { status: 'Kapalı', hint: 'Otomatik moda almak için tıkla' }
        : {
            status: `${MODE[device.state.mode]} · ${device.state.targetTemp} °C`,
            hint: 'Kapatmak için tıkla',
          }
    case 'CURTAIN':
      return device.state.position >= 50
        ? { status: `Açık · %${device.state.position}`, hint: 'Kapatmak için tıkla' }
        : {
            status: device.state.position === 0 ? 'Kapalı' : `%${device.state.position} açık`,
            hint: 'Açmak için tıkla',
          }
    case 'LOCK':
      return device.state.locked
        ? { status: 'Kilitli', hint: 'Kilidi açmak için tıkla' }
        : { status: 'Açık', hint: 'Kilitlemek için tıkla' }
    case 'OVEN':
      return device.state.on
        ? {
            status: `${Math.round(device.state.currentTemp)} / ${device.state.targetTemp} °C`,
            hint: 'Kapatmak için tıkla',
          }
        : { status: 'Kapalı', hint: 'Açmak için tıkla' }
    case 'FAN':
      return device.state.on
        ? { status: `Açık · hız ${device.state.speed}`, hint: 'Kapatmak için tıkla' }
        : { status: 'Kapalı', hint: 'Açmak için tıkla' }
    case 'WASHER':
      return device.state.running
        ? {
            status: `${PROGRAM_LABELS[device.state.program]} · ${formatMinutes(device.state.remainingMin)} kaldı`,
            hint: 'Durdurmak için tıkla',
          }
        : { status: `Hazır · ${PROGRAM_LABELS[device.state.program]}`, hint: 'Başlatmak için tıkla' }
    case 'VACUUM':
      return device.state.status === 'DOCKED'
        ? {
            status: `İstasyonda · ${batteryText(device.state.battery)}`,
            hint: isMower(device.name) ? 'Biçmeye başlatmak için tıkla' : 'Temizliğe başlatmak için tıkla',
          }
        : {
            status: `${vacuumLabels(device.name)[device.state.status]} · ${batteryText(device.state.battery)}`,
            hint: 'İstasyona göndermek için tıkla',
          }
  }
}

const MODE = { OFF: 'Kapalı', HEAT: 'Isıtma', COOL: 'Soğutma', AUTO: 'Otomatik' } as const
