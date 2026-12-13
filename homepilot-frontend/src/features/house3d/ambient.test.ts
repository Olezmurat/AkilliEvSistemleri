import { afterEach, describe, expect, it, vi } from 'vitest'
import { ambientInvalidate, setAmbientFps } from './ambient'

describe('ambientInvalidate', () => {
  afterEach(() => vi.useRealTimers())

  it('coalescesManyRequestsIntoOneFrame', () => {
    vi.useFakeTimers()
    setAmbientFps(20)
    const invalidate = vi.fn()
    for (let i = 0; i < 5; i++) ambientInvalidate(invalidate)
    vi.advanceTimersByTime(49)
    expect(invalidate).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(invalidate).toHaveBeenCalledTimes(1)
    ambientInvalidate(invalidate)
    vi.advanceTimersByTime(50)
    expect(invalidate).toHaveBeenCalledTimes(2)
  })
})
