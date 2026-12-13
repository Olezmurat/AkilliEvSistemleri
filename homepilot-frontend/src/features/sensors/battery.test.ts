import { describe, expect, it } from 'vitest'
import { batteryStatus, formatHours } from './battery'

describe('batteryStatus', () => {
  it('chargesFromSolarSurplus', () => {
    const s = batteryStatus(50, 3000, 1000)
    expect(s.mode).toBe('charging')
    // 5 kWh boş, 2 kW × 0,95 ile ≈2,6 saat
    expect(s.hours).toBeCloseTo(2.63, 1)
  })

  it('suppliesTheHouseUntilTheReserve', () => {
    const s = batteryStatus(60, 0, 1000)
    expect(s.mode).toBe('supplying')
    // %40 kullanılabilir = 4 kWh, 1 kW'ta 4 saat
    expect(s.hours).toBeCloseTo(4, 5)
  })

  it('fallsBackToTheGridAtTheReserve', () => {
    expect(batteryStatus(20, 0, 1500).mode).toBe('reserve')
  })

  it('reportsFullWhenNothingMoreFits', () => {
    expect(batteryStatus(100, 3000, 500).mode).toBe('full')
  })

  it('capsDischargeAtInverterPower', () => {
    // 9 kW çekiş olsa da en çok 5 kW: 6 kWh / 5 kW = 1,2 sa
    expect(batteryStatus(80, 0, 9000).hours).toBeCloseTo(1.2, 5)
  })
})

describe('formatHours', () => {
  it('formatsInTurkish', () => {
    expect(formatHours(0.5)).toBe('~30 dk')
    expect(formatHours(3.4)).toBe('~3,5 sa')
    expect(formatHours(30)).toBe('1 günden fazla')
  })
})
