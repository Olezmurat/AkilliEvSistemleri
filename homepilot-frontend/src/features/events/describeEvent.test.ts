import { describe, expect, it } from 'vitest'
import type { EventDto } from '../../api/types'
import { describeEvent } from './describeEvent'

const base: EventDto = {
  id: 1,
  deviceId: 1,
  deviceName: 'Salon Lambası',
  roomName: 'Salon',
  actorType: 'USER',
  actorId: 1,
  actorName: 'Ev Sahibi',
  action: 'SET_BRIGHTNESS',
  payload: 40,
  createdAt: '2026-12-11T10:00:00Z',
}

describe('describeEvent', () => {
  it('describesCommandAndEachActorType', () => {
    expect(describeEvent(base)).toEqual({ what: 'Parlaklık %40', who: 'Ev Sahibi', denied: false })
    expect(describeEvent({ ...base, actorType: 'AUTOMATION', actorName: 'Gece' }).who).toBe('Otomasyon: Gece')
    expect(describeEvent({ ...base, actorType: 'SCENE', actorName: 'Eve geldim' }).who).toBe(
      'Sahne: Eve geldim',
    )
    expect(describeEvent({ ...base, actorType: 'SIMULATION', actorId: null, actorName: null }).who).toBe(
      'Simülasyon',
    )
  })

  it('fallsBackForDeletedActors', () => {
    expect(describeEvent({ ...base, actorName: null }).who).toBe('Silinmiş kullanıcı')
    expect(describeEvent({ ...base, actorType: 'AUTOMATION', actorName: null }).who).toBe(
      'Otomasyon: silinmiş',
    )
    expect(describeEvent({ ...base, actorType: 'SCENE', actorName: null }).who).toBe('Sahne: silinmiş')
  })

  it('describesOtherCommands', () => {
    expect(describeEvent({ ...base, action: 'SET_POWER', payload: true }).what).toBe('Aç')
    expect(describeEvent({ ...base, action: 'LOCK', payload: null }).what).toBe('Kilitle')
  })
})

describe('describeEvent ACCESS_DENIED', () => {
  it('describesBlockedChildAttempt', () => {
    const e = {
      ...base,
      actorName: 'Ece',
      action: 'ACCESS_DENIED',
      payload: { action: 'SET_POWER', value: true },
    }
    expect(describeEvent(e)).toEqual({ what: 'Aç denemesi engellendi', who: 'Ece', denied: true })
  })
})
