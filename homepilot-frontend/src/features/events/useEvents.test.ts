import { describe, expect, it } from 'vitest'
import type { EventDto } from '../../api/types'
import { mergeNewest } from './useEvents'

const ev = (id: number) => ({ id }) as EventDto
const data = {
  pages: [
    { items: [ev(20), ev(19)], nextBefore: 19 },
    { items: [ev(18)], nextBefore: null },
  ],
  pageParams: [undefined, 19],
}

describe('mergeNewest', () => {
  it('resetsToFirstPageWhenNewEventsLeaveAGap', () => {
    const head = { items: [ev(90), ev(80)], nextBefore: 80 }
    expect(mergeNewest(data, head)).toEqual({ pages: [head], pageParams: [undefined] })
  })

  it('keepsDataWhenNothingIsNew', () => {
    expect(mergeNewest(data, { items: [ev(20), ev(19)], nextBefore: 19 })).toBe(data)
  })
})
