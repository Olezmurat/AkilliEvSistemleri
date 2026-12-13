import { describe, expect, it } from 'vitest'
import { initialQuality, lowerQuality } from './quality'

describe('quality', () => {
  it('startsLowOnPhones', () => {
    expect(initialQuality({ width: 390, coarsePointer: true })).toBe('low')
    expect(initialQuality({ width: 700, coarsePointer: false })).toBe('low')
  })

  it('startsHighOnDesktopUnlessMemoryIsSmall', () => {
    expect(initialQuality({ width: 1440, coarsePointer: false, deviceMemoryGb: 16 })).toBe('high')
    expect(initialQuality({ width: 1440, coarsePointer: false, deviceMemoryGb: 4 })).toBe('medium')
  })

  it('stepsDownButNeverBelowLow', () => {
    expect(lowerQuality('high')).toBe('medium')
    expect(lowerQuality('medium')).toBe('low')
    expect(lowerQuality('low')).toBe('low')
  })
})
