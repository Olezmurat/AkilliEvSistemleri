import { describe, expect, it } from 'vitest'
import { initialQuality, lowerQuality, readQuality, saveQuality } from './quality'

describe('quality', () => {
  it('startsLowOnPhones', () => {
    expect(initialQuality({ width: 390, coarsePointer: true })).toBe('low')
    expect(initialQuality({ width: 700, coarsePointer: false })).toBe('low')
  })

  it('startsMediumOnDesktopAndLowWhenMemoryIsSmall', () => {
    expect(initialQuality({ width: 1440, coarsePointer: false, deviceMemoryGb: 16 })).toBe('medium')
    expect(initialQuality({ width: 1440, coarsePointer: false, deviceMemoryGb: 4 })).toBe('low')
  })

  it('manualChoiceIsRemembered', () => {
    saveQuality('high')
    expect(readQuality()).toBe('high')
    localStorage.removeItem('homepilot.3d.quality')
  })

  it('stepsDownButNeverBelowLow', () => {
    expect(lowerQuality('high')).toBe('medium')
    expect(lowerQuality('medium')).toBe('low')
    expect(lowerQuality('low')).toBe('low')
  })
})
