import { describe, expect, it } from 'vitest'
import type { Room } from '../../api/types'
import { placeRooms } from './layout'
import { advance, doorOpen, hallwayX, route, steer, sweepPath } from './movement'

const NAMES = ['Salon', 'Mutfak', 'Yatak Odası', 'Banyo', 'Koridor']

/** Beş odalı ev. */
function house() {
  const rooms: Room[] = NAMES.map((name, i) => ({
    id: i + 1,
    name,
    sortOrder: i,
    devices: [],
    sensors: [],
  }))
  return placeRooms(rooms)
}

const centerOf = (placed: ReturnType<typeof house>, name: string) =>
  placed.find((p) => p.room.name === name)!.center

describe('route', () => {
  it('walksThroughTheHallwayBetweenRooms', () => {
    const placed = house()
    const hx = hallwayX(placed)!
    const salon = centerOf(placed, 'Salon')
    const bedroom = centerOf(placed, 'Yatak Odası')
    expect(route(salon, bedroom, hx)).toEqual([[hx, salon[1]], [hx, bedroom[1]], bedroom])
  })

  it('isEmptyWhenAlreadyThere', () => {
    expect(route([1, 2], [1, 2], 0)).toEqual([])
  })
})

describe('advance', () => {
  it('movesAlongTheWaypointsAndDropsReachedOnes', () => {
    const r = advance(
      [0, 0],
      [
        [1, 0],
        [1, 2],
      ],
      1.5,
    )
    expect(r.pos[0]).toBeCloseTo(1)
    expect(r.pos[1]).toBeCloseTo(0.5)
    expect(r.path).toEqual([[1, 2]])
  })
})

describe('doorOpen', () => {
  it('opensOnlyWhenUnlockedAndContactIsOpen', () => {
    expect(doorOpen(false, 1)).toBe(true)
    expect(doorOpen(false, 0)).toBe(false)
    expect(doorOpen(true, 1)).toBe(false)
    expect(doorOpen(false, undefined)).toBe(true)
  })
})

describe('sweepPath', () => {
  it('staysInsideTheRoomWithAMargin', () => {
    const placed = house()
    const salon = placed.find((p) => p.room.name === 'Salon')!
    const path = sweepPath(salon, 0.45, 0.4)
    expect(path.length).toBeGreaterThan(4)
    for (const [x, z] of path) {
      expect(Math.abs(x - salon.center[0])).toBeLessThanOrEqual(salon.rect.w / 2 - 0.45 + 1e-9)
      expect(Math.abs(z - salon.center[1])).toBeLessThanOrEqual(salon.rect.d / 2 - 0.45 + 1e-9)
    }
  })

  it('zigzagsInLanes', () => {
    const placed = house()
    const bath = placed.find((p) => p.room.name === 'Banyo')!
    const path = sweepPath(bath, 0.45, 0.4)
    // her şerit bir uçtan öbürüne gider, sonra bir şerit aşağı kayar
    expect(path[0][1]).toBeCloseTo(path[1][1])
    expect(path[0][0]).toBeCloseTo(-path[1][0] + 2 * bath.center[0])
    expect(path[2][1] - path[1][1]).toBeCloseTo(0.4)
  })
})

describe('steer', () => {
  it('turnsInPlaceBeforeDrivingTowardABehindTarget', () => {
    const r = steer([0, 0], 0, [0, -1], 0.1, 0.1)
    expect(r.pos).toEqual([0, 0])
    expect(r.heading).toBeCloseTo(0.1)
  })

  it('drivesForwardWhenFacingTheTarget', () => {
    const r = steer([0, 0], 0, [0, 1], 0.1, 0.1)
    expect(r.pos[1]).toBeCloseTo(0.1)
    expect(r.arrived).toBe(false)
  })
})
