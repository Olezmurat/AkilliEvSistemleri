import { describe, expect, it } from 'vitest'
import { formatKwh } from './format'

describe('formatKwh', () => {
  it('usesTwoDecimals', () => {
    expect(formatKwh(0.03)).toBe('0,03')
    expect(formatKwh(1)).toBe('1,00')
    expect(formatKwh(1234.5)).toBe('1.234,50')
  })
})
