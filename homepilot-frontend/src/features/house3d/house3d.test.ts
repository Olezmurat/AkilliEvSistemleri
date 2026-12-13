import { describe, expect, it } from 'vitest'
import type { Device, Room } from '../../api/types'
import { fan, light, lock, oven, thermostat, vacuum, washer } from '../../test/fixtures'
import {
  CEILING_Y,
  HOUSE,
  insidePose,
  livingCenterX,
  pillarPoints,
  placeDevices,
  placeRooms,
  wallOpenings,
} from './layout'
import { describeQuick, quickAction } from './quickAction'
import { roomRoute, vacuumTarget } from './movement'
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
      ['Salon', 'Mutfak', 'Yatak Odası', 'Banyo', 'Koridor', 'Çocuk Odası'].map((n, i) => room(i, n)),
    )
    expect(HOUSE).toEqual({ w: 14.5, d: 8 })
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

describe('wallOpenings', () => {
  // planın merkezine göre: x − 7.25, z − 4
  it('putsBedroomAndLivingRoomDoorsOnTheCorridorLeftWall', () => {
    const doors = wallOpenings([2.25, -4], [2.25, 4])
    expect(doors.map((d) => +d.at.toFixed(3))).toEqual([2.65, 4.4])
    // duvar +Z boyunca uzanır: yerel +Z dünyada −X, yani odaların tarafı
    expect(doors.every((d) => d.side === 1)).toBe(true)
  })

  it('opensTheBathroomDoorIntoTheBathroom', () => {
    const [door] = wallOpenings([3.75, -4], [3.75, -0.5])
    expect(door.at).toBeCloseTo(2.6)
    expect(door).toMatchObject({ width: 0.8, side: -1 })
  })

  it('ignoresWallsWithoutDoors', () => {
    expect(wallOpenings([-7.25, -4], [2.25, -4])).toEqual([])
    expect(wallOpenings([0, 0], [0, 0])).toEqual([])
  })

  it('childRoomDoorOpensFromTheSalon', () => {
    // salonun arka duvarı (z = 3.5): çocuk odasının kapısı x ≈ 1.75'te, kanat odanın içine (−Z)
    const doors = wallOpenings([-7.25, -0.5], [2.25, -0.5])
    expect(doors).toHaveLength(1)
    expect(doors[0].at).toBeCloseTo(1.75)
    expect(doors[0]).toMatchObject({ width: 0.9, side: -1 })
  })
})

describe('insidePose', () => {
  const names = ['Salon', 'Mutfak', 'Yatak Odası', 'Banyo', 'Koridor', 'Çocuk Odası']
  const placed = placeRooms(names.map((n, i) => room(i + 1, n)))

  it('insidePoseStaysInsideTheRoomForEveryRoom', () => {
    for (const p of placed) {
      const { position } = insidePose(p)
      const x0 = p.center[0] - p.rect.w / 2
      const z0 = p.center[1] - p.rect.d / 2
      expect(position[1]).toBeCloseTo(1.6)
      expect(position[0] - x0).toBeGreaterThanOrEqual(0.3)
      expect(x0 + p.rect.w - position[0]).toBeGreaterThanOrEqual(0.3)
      expect(position[2] - z0).toBeGreaterThanOrEqual(0.3)
      expect(z0 + p.rect.d - position[2]).toBeGreaterThanOrEqual(0.3)
    }
  })

  it('insidePoseLooksTowardRoomCenter', () => {
    for (const p of placed) {
      const { target } = insidePose(p)
      expect(target).toEqual([p.center[0], 1.2, p.center[1]])
    }
    // çocuk odasına salondaki kapıdan girilir: kapının 1,2 m içinde (açık kanat yanında kalmasın)
    const kids = placed.find((p) => p.room.name === 'Çocuk Odası')!
    const { position } = insidePose(kids)
    expect(position[0]).toBeCloseTo(1.75 - HOUSE.w / 2)
    expect(position[2]).toBeCloseTo(3.5 - 1.2 - HOUSE.d / 2)
  })
})

describe('childRoom', () => {
  it('salonTvFacesTheSofaInTheRightHalf', () => {
    const tv = {
      ...light,
      id: 4,
      type: 'PLUG',
      name: 'TV Prizi',
      state: { on: false, powerW: 0, nominalW: 120 },
    } as Device
    const [salon] = placeRooms([room(1, 'Salon', [tv])])
    const left = salon.center[0] - salon.rect.w / 2
    expect(placeDevices(salon).get(4)!.position[0]).toBeCloseTo(livingCenterX(salon.rect) - HOUSE.w / 2)
    expect(livingCenterX(salon.rect)).toBeCloseTo(salon.rect.x + salon.rect.w - 3.25)
    expect(left).toBeLessThan(0)
  })

  it('childRoomSitsLeftOfBedroom', () => {
    const [kids, bed] = placeRooms([room(6, 'Çocuk Odası'), room(3, 'Yatak Odası')])
    expect(kids.rect).toEqual({ x: 0, z: 0, w: 3.5, d: 3.5 })
    expect(kids.rect.x + kids.rect.w).toBe(bed.rect.x)
  })

  it('doorwaysStayClearOfDevices', () => {
    const names = ['Salon', 'Mutfak', 'Yatak Odası', 'Banyo', 'Koridor', 'Çocuk Odası']
    const curtain = { ...light, id: 0, type: 'CURTAIN', state: { position: 0 } } as Device
    const plug = {
      ...light,
      id: 0,
      type: 'PLUG',
      name: 'Priz',
      state: { on: false, powerW: 0, nominalW: 10 },
    } as Device
    let id = 100
    const placed = placeRooms(
      names.map((n, i) =>
        room(
          i + 1,
          n,
          [light, thermostat, curtain, plug].map((d) => ({ ...d, id: id++, roomId: i + 1 }) as Device),
        ),
      ),
    )
    // kapı merkezleri (planın merkezine göre)
    const doors: [number, number][] = [
      [2.25, -1.35],
      [2.25, 0.4],
      [3.75, -1.4],
      [3.75, 0.4],
      [-5.5, -0.5],
    ]
    for (const p of placed) {
      for (const [, place] of placeDevices(p)) {
        for (const [dx, dz] of doors) {
          expect(Math.hypot(place.position[0] - dx, place.position[2] - dz)).toBeGreaterThan(0.6)
        }
      }
    }
  })
})

describe('pillarPoints', () => {
  it('putsOnePillarOnEachCornerAndTallOnesOnTheBackAndLeftWalls', () => {
    const placed = placeRooms(
      ['Salon', 'Mutfak', 'Yatak Odası', 'Banyo', 'Koridor', 'Çocuk Odası', 'Kiler'].map((n, i) =>
        room(i, n),
      ),
    )
    const pillars = pillarPoints(placed)
    // z = 0 ve 3.5 sıralarında 5 (x = 0, 3.5, 9.5, 11, 14.5), z = 8'de 4 direk; arkadaki ek oda sayılmaz
    expect(pillars).toHaveLength(14)
    const at = (x: number, z: number) =>
      pillars.find((p) => p.x === x - HOUSE.w / 2 && p.z === z - HOUSE.d / 2)
    expect(at(0, 8)?.tall).toBe(true)
    expect(at(14.5, 0)?.tall).toBe(true)
    expect(at(14.5, 8)?.tall).toBe(false)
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

  it('lightHangsFromTheCeilingAtRoomCenter', () => {
    for (const name of ['Salon', 'Koridor', 'Çocuk Odası']) {
      const lamp = { ...light, id: 11, name: name + ' Lambası' }
      const [placed] = placeRooms([room(5, name, [lamp])])
      const [x, y, z] = placeDevices(placed).get(11)!.position
      expect(x).toBeCloseTo(placed.center[0])
      expect(z).toBeCloseTo(placed.center[1])
      expect(y).toBeCloseTo(CEILING_Y - 0.05)
    }
  })

  it('computerSitsOnTheBedroomDeskFacingTheChair', () => {
    const pc: Device = {
      id: 13,
      name: 'Bilgisayar Prizi',
      type: 'PLUG',
      state: { on: false, powerW: 0, nominalW: 250 },
    } as Device
    const tv: Device = { ...pc, id: 4, name: 'TV Prizi' } as Device
    const [placed] = placeRooms([room(3, 'Yatak Odası', [pc, tv])])
    const places = placeDevices(placed)
    const left = placed.center[0] - placed.rect.w / 2
    const front = placed.center[1] + placed.rect.d / 2
    const [x, y, z] = places.get(13)!.position
    // çalışma masasının üstü (Furniture.tsx: masa merkezi sol duvardan 1.4 m, ön duvardan 0.42 m, üstü 0.745 m)
    expect(x).toBeCloseTo(left + 1.4)
    expect(z).toBeCloseTo(front - 0.42)
    expect(y).toBeCloseTo(0.745)
    // ekran odaya (−Z, sandalyeye) bakar
    expect(places.get(13)!.rotationY).toBeCloseTo(Math.PI)
    // aynı odadaki başka priz masaya değil arka duvara gider
    expect(places.get(4)!.position[2]).toBeLessThan(placed.center[1])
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

  it('quickActionCoversNewTypes', () => {
    expect(quickAction(oven)).toEqual({ deviceId: 17, action: 'SET_POWER', value: false })
    expect(quickAction(fan)).toEqual({ deviceId: 19, action: 'SET_POWER', value: false })
    expect(quickAction(washer)).toEqual({ deviceId: 18, action: 'START', value: 'NORMAL' })
    const running = { ...washer, state: { running: true, program: 'ECO', remainingMin: 40 } } as Device
    expect(quickAction(running)).toEqual({ deviceId: 18, action: 'STOP' })
    expect(quickAction(vacuum)).toEqual({ deviceId: 20, action: 'START' })
    const cleaning = {
      ...vacuum,
      state: { status: 'CLEANING', battery: 80, roomId: 1, roomMin: 0 },
    } as Device
    expect(quickAction(cleaning)).toEqual({ deviceId: 20, action: 'DOCK' })
    expect(describeQuick(oven).status).toBe('142 / 180 °C')
    expect(describeQuick(running).status).toBe('Eko · 40 dk kaldı')
    expect(describeQuick(vacuum).status).toBe('İstasyonda · %100')
  })

  it('fractionalStateReadsAsWholeNumbers', () => {
    const running = { ...washer, state: { running: true, program: 'ECO', remainingMin: 39.2 } } as Device
    expect(describeQuick(running).status).toBe('Eko · 40 dk kaldı')
    const cleaning = {
      ...vacuum,
      state: { status: 'CLEANING', battery: 97.35, roomId: 1, roomMin: 0.4 },
    } as Device
    expect(describeQuick(cleaning).status).toBe('Temizliyor · %97')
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

/** Örnek evin (V2, V10, V11, V12) 25 cihazı, odalarına göre. */
function seedHouse() {
  const plug = (name: string, nominalW: number, on = false) =>
    ({ type: 'PLUG', name, state: { on, powerW: on ? nominalW : 0, nominalW } }) as const
  const lamp = (name: string) => ({ type: 'LIGHT', name, state: { on: false, brightness: 80 } }) as const
  const ac = (name: string) => ({ type: 'THERMOSTAT', name, state: { mode: 'OFF', targetTemp: 22 } }) as const
  const curtain = (name: string) => ({ type: 'CURTAIN', name, state: { position: 0 } }) as const
  const spec: Record<string, { type: Device['type']; name: string; state: unknown }[]> = {
    Salon: [
      lamp('Salon Lambası'),
      ac('Salon Kliması'),
      curtain('Salon Perdesi'),
      plug('TV Prizi', 120),
      plug('Akıllı Hoparlör', 15),
      { type: 'FAN', name: 'Tavan Vantilatörü', state: fan.state },
      { type: 'VACUUM', name: 'Robot Süpürge', state: vacuum.state },
    ],
    Mutfak: [
      lamp('Mutfak Lambası'),
      plug('Kahve Makinesi Prizi', 1000),
      plug('Davlumbaz', 120),
      plug('Buzdolabı', 150, true),
      { type: 'OVEN', name: 'Fırın', state: oven.state },
      { type: 'WASHER', name: 'Bulaşık Makinesi', state: { ...washer.state, program: 'ECO' } },
    ],
    'Yatak Odası': [
      lamp('Yatak Odası Lambası'),
      ac('Yatak Odası Kliması'),
      curtain('Yatak Odası Perdesi'),
      plug('Bilgisayar Prizi', 250),
    ],
    Banyo: [
      lamp('Banyo Lambası'),
      plug('Termosifon', 2000),
      plug('Havlupan', 300),
      { type: 'WASHER', name: 'Çamaşır Makinesi', state: washer.state },
    ],
    Koridor: [
      lamp('Koridor Lambası'),
      { type: 'LOCK', name: 'Giriş Kapısı Kilidi', state: { locked: true } },
    ],
    'Çocuk Odası': [lamp('Çocuk Odası Lambası'), curtain('Çocuk Odası Perdesi')],
  }
  let id = 1
  return placeRooms(
    Object.entries(spec).map(([name, devices], i) =>
      room(
        i + 1,
        name,
        devices.map((d) => ({ ...light, ...d, id: id++, roomId: i + 1 }) as Device),
      ),
    ),
  )
}

describe('appliances', () => {
  it('everyNewDeviceIsPlacedInsideItsRoom', () => {
    const placed = seedHouse()
    expect(placed.flatMap((p) => p.room.devices)).toHaveLength(25)
    for (const p of placed) {
      const places = placeDevices(p)
      const x0 = p.rect.x - HOUSE.w / 2
      const z0 = p.rect.z - HOUSE.d / 2
      for (const device of p.room.devices) {
        const [x, y, z] = places.get(device.id)!.position
        // kapı kilidi kapı çizgisinde durur: ön duvarın üstü sayılır
        expect(x, device.name).toBeGreaterThanOrEqual(x0 - 1e-6)
        expect(x, device.name).toBeLessThanOrEqual(x0 + p.rect.w + 1e-6)
        expect(z, device.name).toBeGreaterThanOrEqual(z0 - 1e-6)
        expect(z, device.name).toBeLessThanOrEqual(z0 + p.rect.d + 1e-6)
        expect(y, device.name).toBeLessThanOrEqual(CEILING_Y)
      }
    }
  })

  it('kitchenAppliancesDoNotOverlap', () => {
    const kitchen = seedHouse().find((p) => p.room.name === 'Mutfak')!
    const places = placeDevices(kitchen)
    const floor = kitchen.room.devices
      .filter((d) => d.type !== 'LIGHT' && d.name !== 'Davlumbaz')
      .map((d) => [d.name, places.get(d.id)!.position] as const)
    for (let i = 0; i < floor.length; i++)
      for (let j = i + 1; j < floor.length; j++) {
        const [a, pa] = floor[i]
        const [b, pb] = floor[j]
        expect(Math.hypot(pa[0] - pb[0], pa[2] - pb[2]), `${a} – ${b}`).toBeGreaterThanOrEqual(0.55)
      }
  })

  it('vacuumTargetFollowsStatus', () => {
    const placed = seedHouse()
    const dock: [number, number] = [-6.8, 3.6]
    const kitchen = placed.find((p) => p.room.name === 'Mutfak')!
    const cleaning = { status: 'CLEANING', battery: 80, roomId: kitchen.room.id, roomMin: 1 } as const
    expect(vacuumTarget(cleaning, placed, dock)).toEqual(kitchen.center)
    expect(vacuumTarget({ ...cleaning, status: 'RETURNING' }, placed, dock)).toEqual(dock)
    expect(vacuumTarget({ ...cleaning, status: 'DOCKED', roomId: null }, placed, dock)).toEqual(dock)
  })

  it('vacuumRouteGoesThroughDoors', () => {
    const placed = seedHouse()
    const salon = placed.find((p) => p.room.name === 'Salon')!
    const kids = placed.find((p) => p.room.name === 'Çocuk Odası')!
    const kitchen = placed.find((p) => p.room.name === 'Mutfak')!
    // salondan mutfağa: salon kapısı (x 2.25, z 0.4) ve mutfak kapısından (x 3.75, z 0.4) geçer
    const path = roomRoute(salon.center, kitchen.center, placed)
    expect(path.some(([x, z]) => Math.abs(x - 2.25) < 0.5 && Math.abs(z - 0.4) < 0.05)).toBe(true)
    expect(path.some(([x, z]) => Math.abs(x - 3.75) < 0.5 && Math.abs(z - 0.4) < 0.05)).toBe(true)
    expect(path.at(-1)).toEqual(kitchen.center)
    // çocuk odasına koridordan değil salondan girilir (kapı x −5.5, z −0.5)
    const toKids = roomRoute(kitchen.center, kids.center, placed)
    expect(toKids.some(([x, z]) => Math.abs(x + 5.5) < 0.05 && Math.abs(z + 0.5) < 0.5)).toBe(true)
    // aynı odada düz gider
    expect(roomRoute(salon.center, [salon.center[0] + 1, salon.center[1]], placed)).toHaveLength(1)
  })
})
