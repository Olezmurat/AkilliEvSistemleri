import { describe, expect, it } from 'vitest'
import type { Me } from '../../api/types'
import { canControl } from './useCanControl'

const child: Me = { id: 3, username: 'cocuk', displayName: 'Ece', role: 'CHILD', roomId: 6 }

describe('canControl', () => {
  it('limitsChildrenToTheirOwnRoom', () => {
    expect(canControl(child, { roomId: 6 })).toBe(true)
    expect(canControl(child, { roomId: 1 })).toBe(false)
    expect(canControl({ ...child, roomId: null }, { roomId: 6 })).toBe(false)
  })

  it('letsOwnersAndMembersUseEverything', () => {
    expect(canControl({ ...child, role: 'OWNER', roomId: null }, { roomId: 1 })).toBe(true)
    expect(canControl({ ...child, role: 'MEMBER', roomId: null }, { roomId: 1 })).toBe(true)
  })
})
