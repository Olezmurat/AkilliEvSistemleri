import { describe, expect, it } from 'vitest'
import { axisDigits, formatKwh, niceTicks } from './format'

describe('formatKwh', () => {
  it('usesTwoDecimals', () => {
    expect(formatKwh(0.03)).toBe('0,03')
    expect(formatKwh(1)).toBe('1,00')
    expect(formatKwh(1234.5)).toBe('1.234,50')
  })
})

describe('niceTicks', () => {
  it('stepsEvenlyFromZeroAndCoversMax', () => {
    expect(niceTicks(0.047)).toEqual([0, 0.02, 0.04, 0.06])
    expect(niceTicks(1.3)).toEqual([0, 0.5, 1, 1.5])
    expect(niceTicks(7)).toEqual([0, 2, 4, 6, 8])
  })

  it('neverStepsBelowWhatTwoDecimalsCanShow', () => {
    expect(niceTicks(0.004)).toEqual([0, 0.01])
    expect(niceTicks(0)).toEqual([0, 0.01])
  })
})

describe('axisDigits', () => {
  const p = (min: number, max: number) => ({ bucket: '2026-12-11T12:00:00Z', avg: (min + max) / 2, min, max })

  it('usesOneDecimalForNarrowRange', () => {
    expect(axisDigits([p(20.6, 20.9), p(20.7, 21.1)])).toBe(1)
  })

  it('usesWholeNumbersForWideRange', () => {
    expect(axisDigits([p(18.6, 19), p(21, 21.4)])).toBe(0)
  })

  it('handlesNoPoints', () => {
    expect(axisDigits([])).toBe(0)
  })
})
