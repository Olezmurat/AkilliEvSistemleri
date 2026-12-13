import { describe, expect, it } from 'vitest'
import { CUTAWAY_DISTANCE, onRoomBoundary, pillarHeightFor, shellFor, wallHeightFor } from './shell'

// planın merkezine göre bir oda: x −7.25…−3.75, z −4…−0.5 (çocuk odası)
const kids = { x0: -7.25, z0: -4, x1: -3.75, z1: -0.5 }

describe('shellFor', () => {
  it('viewModeFollowsDistanceAndSelection', () => {
    expect(shellFor(20, null, false)).toBe('outside')
    expect(shellFor(CUTAWAY_DISTANCE - 4, null, false)).toBe('cutaway')
    expect(shellFor(30, 3, false)).toBe('inside')
  })

  it('heatAndEnergyViewsAlwaysLiftTheRoof', () => {
    // Sıcaklık ve enerji görünümleri zemini boyar; çatı kapalıyken görünmezdi.
    expect(shellFor(30, null, true)).toBe('cutaway')
  })
})

describe('wallHeightFor', () => {
  it('insideRoomWallsAreTallOthersLow', () => {
    // çocuk odasının sağ duvarı (yatak odasıyla ortak) ve ön duvarı (salonla ortak) tam boy
    expect(wallHeightFor('inside', [-3.75, -4], [-3.75, -0.5], kids, false)).toBe(2.6)
    expect(wallHeightFor('inside', [-7.25, -0.5], [2.25, -0.5], kids, false)).toBe(2.6)
    // başka odanın duvarı alçak
    expect(wallHeightFor('inside', [2.25, -4], [2.25, 4], kids, true)).toBe(0.9)
  })

  it('outsideIsClosedAndCutawayKeepsTheOldRule', () => {
    expect(wallHeightFor('outside', [2.25, -4], [2.25, 4], null, false)).toBe(2.6)
    expect(wallHeightFor('cutaway', [2.25, -4], [2.25, 4], null, false)).toBe(0.9)
    expect(wallHeightFor('cutaway', [-7.25, -4], [2.25, -4], null, true)).toBe(2.6)
  })
})

describe('onRoomBoundary', () => {
  it('countsOnlySegmentsLyingOnAnEdge', () => {
    expect(onRoomBoundary([-7.25, -4], [-3.75, -4], kids)).toBe(true)
    expect(onRoomBoundary([-5, -2], [-4, -2], kids)).toBe(false)
    // aynı çizgide ama odanın dışında kalan duvar
    expect(onRoomBoundary([-3.75, 0], [-3.75, 4], kids)).toBe(false)
  })
})

describe('pillarHeightFor', () => {
  it('raisesOnlyTheInsideRoomCornersWhenInside', () => {
    expect(pillarHeightFor('inside', [-3.75, -0.5], kids, false)).toBe(2.6)
    expect(pillarHeightFor('inside', [2.25, 4], kids, true)).toBe(0.9)
    expect(pillarHeightFor('outside', [2.25, 4], null, false)).toBe(2.6)
    expect(pillarHeightFor('cutaway', [2.25, 4], null, false)).toBe(0.9)
  })
})
