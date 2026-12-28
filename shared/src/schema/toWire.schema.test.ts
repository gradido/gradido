// AI-GENERATED — not an architecture reference
import { describe, expect, it } from 'bun:test'
import * as v from 'valibot'
import { avatarColorIndex, GradidoUnit, Uuid } from '../data'
import { transactionViewSchema, transactionViewWireSchema } from './toWire.schema'

describe('transaction view', () => {
  const user = {
    communityUuid: Uuid.v4(),
    gradidoID: Uuid.v4(),
    alias: 'bibi',
    avatarUpdatedAt: null,
    foreign: false,
    firstName: 'Bibi',
    lastName: 'Blocksberg',
  }
  const view = {
    id: 1,
    typeId: 1,
    amount: GradidoUnit.fromNumber(10),
    balance: GradidoUnit.fromNumber(10),
    balanceDate: new Date(Date.UTC(2026, 7, 1)),
    previousBalance: null,
    decay: { decay: GradidoUnit.fromNumber(0), start: null, end: null, duration: null },
    memo: 'creation for August',
    linkedUser: user,
    linkId: null,
    viaThankYouCard: false,
    thankYouCardLabel: null,
    greeting: null,
    picture: { motif: null, hasPicture: true },
    reaction: null,
    canReact: false,
  }

  it('reads what the database left empty as undefined, so the wire leaves it out', () => {
    const parsed = v.parse(transactionViewSchema, view)
    expect(Object.values(parsed).includes(null)).toBe(false)
    expect(Object.values(parsed.decay).includes(null)).toBe(false)
    expect(parsed.linkedUser?.avatarUpdatedAt).toBeUndefined()
    expect(parsed.picture).toEqual({ motif: undefined, hasPicture: true })
    const wire = v.parse(transactionViewWireSchema, {
      ...parsed,
      linkedUser: { ...parsed.linkedUser, communityName: 'Gradido Akademie' },
    })
    expect(JSON.parse(JSON.stringify(wire)).reaction).toBeUndefined()
    expect(wire.linkedUser.gradidoID).toBe(user.gradidoID.toString())
    expect(wire.linkedUser.avatarColorIndex).toBe(avatarColorIndex('Bibi', 'Blocksberg'))
    expect(wire.linkedUser.communityName).toBe('Gradido Akademie')
    expect(wire.linkedUser).not.toHaveProperty('firstName')
  })

  it('needs a user on the wire: a creation gets the stand-in before it goes out', () => {
    expect(() => v.parse(transactionViewWireSchema, { ...view, linkedUser: null })).toThrow()
  })
})
