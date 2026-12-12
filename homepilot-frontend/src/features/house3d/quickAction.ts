import type { Device, DeviceCommand } from '../../api/types'

/** 3D evde cihaza tıklanınca gönderilecek tek komut: aç/kapat, perde aç/kapat, kilitle/aç. */
export function quickAction(device: Device): DeviceCommand {
  const deviceId = device.id
  switch (device.type) {
    case 'LIGHT':
    case 'PLUG':
      return { deviceId, action: 'SET_POWER', value: !device.state.on }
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
  }
}

const MODE = { OFF: 'Kapalı', HEAT: 'Isıtma', COOL: 'Soğutma', AUTO: 'Otomatik' } as const
