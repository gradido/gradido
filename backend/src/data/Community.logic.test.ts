// AI-GENERATED — not an architecture reference
import { describe, expect, it } from '@jest/globals'
import { Uuid } from 'shared'
import { isSameCommunity } from './Community.logic'

const A_UUID = Uuid.parse('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')

describe('isSameCommunity', () => {
  it('says yes only for the same uuid', () => {
    expect(isSameCommunity(A_UUID, Uuid.parse(A_UUID.toString()))).toBe(true)
    expect(isSameCommunity(A_UUID, Uuid.parse('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'))).toBe(false)
  })

  /**
   * ⛔ Missing is "cannot say", and that answers false. Callers use this to decide whether
   * they may speak FOR a community -- name it, build a member's address in it -- so a
   * wrong yes puts a wrong address in front of somebody, while a wrong no only leaves a
   * line off.
   */
  it.each([
    [null, null],
    [undefined, undefined],
    [A_UUID, null],
    [null, A_UUID],
  ])('cannot say for (%s, %s)', (left, right) => {
    expect(isSameCommunity(left, right)).toBe(false)
  })
})
