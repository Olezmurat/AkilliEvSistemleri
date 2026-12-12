import { describe, expect, it } from 'vitest'
import type { Device, Room } from '../../api/types'
import { light, lock, thermostat } from '../../test/fixtures'
import { HOUSE, placeDevices, placeRooms } from './layout'
import { describeQuick, quickAction } from './quickAction'
import { daylightAt, skyAt } from './daylight'
import { devicePowerW, heatColor } from './insights'
import { floorKindOf } from './textures'

const room = (id: number, name: string, devices: Room['devices'] = []): Room => ({
  id,
  name,
  sortOrder: id,
  devices,
  sensors: [],
})

describe('placeRooms', () => {
  it('knownRoomsFitInsideTheHouse', () => {
    const placed = placeRooms(
      ['Salon', 'Mutfak', 'Yatak Odası', 'Banyo', 'Koridor'].map((n, i) => room(i, n)),
    )
    for (const { rect, center } of placed) {
      expect(rect.x + rect.w).toBeLessThanOrEqual(HOUSE.w)
      expect(rect.z + rect.d).toBeLessThanOrEqual(HOUSE.d)
      expect(Math.abs(center[0])).toBeLessThan(HOUSE.w / 2)
      expect(Math.abs(center[1])).toBeLessThan(HOUSE.d / 2)
    }
  })

  it('unknownRoomsGoBehindTheHouseWithoutOverlapping', () => {
    const [a, b] = placeRooms([room(1, 'Çalışma Odası'), room(2, 'Kiler')])
    expect(a.rect.z).toBeLessThan(0)
    expect(b.rect.x).toBeGreaterThanOrEqual(a.rect.x + a.rect.w)
  })
})

describe('placeDevices', () => {
  it('givesEveryDeviceAPlaceAndSpreadsSameTypes', () => {
    const second = { ...light, id: 99, name: 'İkinci Lamba' }
    const [placed] = placeRooms([room(1, 'Salon', [light, second, thermostat])])
    const places = placeDevices(placed)
    expect(places.size).toBe(3)
    expect(places.get(99)!.position[0]).not.toBe(places.get(light.id)!.position[0])
  })
})

describe('quickAction', () => {
  it('togglesEachDeviceType', () => {
    expect(quickAction(light)).toEqual({ deviceId: 1, action: 'SET_POWER', value: true })
    expect(quickAction(thermostat)).toEqual({ deviceId: 2, action: 'SET_MODE', value: 'OFF' })
    expect(quickAction({ ...thermostat, state: { mode: 'OFF', targetTemp: 22 } } as Device).value).toBe(
      'AUTO',
    )
    expect(quickAction(lock)).toEqual({ deviceId: 12, action: 'UNLOCK' })
    const curtain = { ...light, type: 'CURTAIN', state: { position: 30 } } as const
    expect(quickAction(curtain).value).toBe(100)
  })

  it('describesStateAndNextStep', () => {
    expect(describeQuick(light)).toEqual({ status: 'Kapalı', hint: 'Açmak için tıkla' })
    expect(describeQuick(lock).status).toBe('Kilitli')
  })
})

describe('daylightAt', () => {
  it('followsIstanbulHours', () => {
    expect(daylightAt('2026-12-11T10:00:00Z')).toBe(1) // 13:00
    expect(daylightAt('2026-12-11T20:00:00Z')).toBe(0) // 23:00
    expect(daylightAt('2026-12-11T04:00:00Z')).toBe(0.5) // 07:00
    expect(daylightAt(undefined)).toBe(1)
  })
})

describe('skyAt', () => {
  it('sunRisesEastPeaksAtNoonSetsWest', () => {
    const morning = skyAt('2026-12-11T05:00:00Z') // 08:00
    const noon = skyAt('2026-12-11T10:00:00Z') // 13:00
    const evening = skyAt('2026-12-11T15:30:00Z') // 18:30
    expect(morning.position[0]).toBeGreaterThan(0)
    expect(evening.position[0]).toBeLessThan(0)
    expect(noon.position[1]).toBeGreaterThan(morning.position[1])
    expect(noon.color).toBe('#fff6e8')
    expect(evening.color).toBe('#ffb070')
  })

  it('isMoonlightAtNight', () => {
    const sky = skyAt('2026-12-11T21:00:00Z') // 00:00
    expect(sky.night).toBe(true)
    expect(sky.intensity).toBeLessThan(1)
    expect(sky.color).toBe('#a9bce0')
  })
})

describe('devicePowerW', () => {
  it('mirrorsServerEnergyModel', () => {
    expect(devicePowerW({ ...light, state: { on: true, brightness: 50 } } as Device)).toBe(5)
    expect(devicePowerW(light)).toBe(0)
    // klima: odada 25 °C, soğutma hedefi 22 °C → çalışıyor
    expect(devicePowerW(thermostat, 25)).toBe(1200)
    expect(devicePowerW(thermostat, 21)).toBe(50)
    expect(devicePowerW({ ...thermostat, state: { mode: 'OFF', targetTemp: 22 } } as Device, 25)).toBe(0)
    expect(devicePowerW(lock)).toBe(0)
  })
})

describe('heatColor', () => {
  it('goesFromBlueThroughNeutralToOrange', () => {
    expect(heatColor(10)).toBe('#38bdf8')
    expect(heatColor(21)).toBe('#e5e5e7')
    expect(heatColor(30)).toBe('#f97316')
  })
})

describe('floorKindOf', () => {
  it('tilesWetRoomsAndWoodElsewhere', () => {
    expect(floorKindOf('Banyo')).toBe('tile')
    expect(floorKindOf('Mutfak')).toBe('tile')
    expect(floorKindOf('Salon')).toBe('wood')
  })
})
