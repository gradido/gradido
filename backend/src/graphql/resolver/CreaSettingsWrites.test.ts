// AI-GENERATED — not an architecture reference
import { CreaResolver } from './CreaResolver'

// The seam this file exists for: the Crea settings page writes TWO tables through two
// different ORMs, and what matters is that each mutation touches only its own. That is
// untested elsewhere - the database layer has its own tests, the admin page has its
// own, and nothing else asks whether saving a model can move the switch that spends.
//
// Mocked rather than driven against a database, because what is under test is WHICH
// CALLS HAPPEN, and that is exactly what a mock can see and a database cannot.
// The real module underneath: the resolver now reaches ROLES → RoleNames through the
// signer check, and a mock that only knows two functions left RoleNames undefined at
// import time. The signer reads are mocked to "nobody configured".
jest.mock('database', () => ({
  ...jest.requireActual('database'),
  dbIsMatchingKeyingActive: jest.fn(),
  dbUpdateHomeCommunity: jest.fn(),
  dbFindFullUserById: jest.fn(),
  dbGetFirstCreationSignerUserId: jest.fn(),
  dbSetFirstCreationSignerUserId: jest.fn(),
}))
jest.mock('@/apis/anthropic/crea/settings', () => ({
  ...jest.requireActual('@/apis/anthropic/crea/settings'),
  defaultCreaModel: () => 'claude-sonnet-5',
  readCreaSettings: jest.fn(),
  writeCreaSettings: jest.fn(),
}))

import {
  dbFindFullUserById,
  dbGetFirstCreationSignerUserId,
  dbIsMatchingKeyingActive,
  dbSetFirstCreationSignerUserId,
  dbUpdateHomeCommunity,
} from 'database'
import { MissingHomeCommunityError } from 'shared'
import { readCreaSettings, writeCreaSettings } from '@/apis/anthropic/crea/settings'

const isActive = dbIsMatchingKeyingActive as jest.Mock
const updateHomeCommunity = dbUpdateHomeCommunity as jest.Mock
const findSigner = dbFindFullUserById as jest.Mock
const setSignerId = dbSetFirstCreationSignerUserId as jest.Mock
const signerId = dbGetFirstCreationSignerUserId as jest.Mock
const readSettings = readCreaSettings as jest.Mock
const writeSettings = writeCreaSettings as jest.Mock

describe('the two writes behind the Crea settings', () => {
  const resolver = new CreaResolver()
  const storedSettings = { model: 'claude-opus-5', effort: 'high', fastMode: true }
  const input = (overrides = {}) => ({
    model: 'claude-opus-5',
    effort: 'high',
    fastMode: true,
    ...overrides,
  })

  beforeEach(() => {
    jest.resetAllMocks()
    readSettings.mockResolvedValue(storedSettings)
    writeSettings.mockResolvedValue(storedSettings)
    updateHomeCommunity.mockResolvedValue(undefined)
    isActive.mockResolvedValue(true)
    signerId.mockResolvedValue(null)
  })

  it('does not touch the keying switch when the moderation settings are saved', async () => {
    await resolver.setCreaSettings(input())

    // ⛔ The separation, asserted from the side that used to break it. When both rode
    // in one mutation, a save of the model carried whatever switch value the form
    // held - so a browser tab open since before somebody else flipped it could revert
    // a paid run, or restart one that had been deliberately stopped.
    expect(writeSettings).toHaveBeenCalled()
    expect(updateHomeCommunity).not.toHaveBeenCalled()
  })

  it("stores the 'disabled' of an admin tab opened before the deploy as 'low'", async () => {
    await resolver.setCreaSettings(input({ effort: 'disabled' }))

    expect(writeSettings).toHaveBeenCalledWith('claude-opus-5', 'low', true)
  })

  it('reads the signer BEFORE the settings write, like the switch', async () => {
    await resolver.setCreaSettings(input())

    // A read that fails after the write would report an error for a save that happened.
    expect(signerId).toHaveBeenCalled()
    expect(signerId.mock.invocationCallOrder[0]).toBeLessThan(
      writeSettings.mock.invocationCallOrder[0],
    )
  })

  it('reports the stored switch alongside the settings it did save', async () => {
    isActive.mockResolvedValue(true)

    const answer = await resolver.setCreaSettings(input())

    // Read rather than carried over, so the page's other section cannot drift out of
    // step with the database it is showing.
    expect(answer.matchingKeyingActive).toBe(true)
    expect(isActive).toHaveBeenCalled()
  })

  it('fails the switch mutation when there is no home community', async () => {
    // An UPDATE that matched no row: reporting the switch as saved would hide a save
    // that did not happen, on the one setting where that means an unnoticed bill.
    updateHomeCommunity.mockRejectedValue(new MissingHomeCommunityError())

    await expect(resolver.setCreaMatchingKeying(true)).rejects.toThrow(MissingHomeCommunityError)
  })

  it('answers the switch mutation with the written state, without reading it back', async () => {
    // ⛔ The page compares the answer with what it sent, so a broken return would make
    // every attempt to switch keying ON snap the box back.
    expect(await resolver.setCreaMatchingKeying(true)).toBe(true)
    expect(await resolver.setCreaMatchingKeying(false)).toBe(false)
    expect(isActive).not.toHaveBeenCalled()
  })

  it('accepts the deprecated switch field in the input and ignores it', async () => {
    // ⚠️ The field exists only so that an admin bundle loaded before the split can
    // still save: GraphQL rejects an unknown key in a variable object outright. Its
    // whole job is to be tolerated, so deleting it must fail something - otherwise the
    // next cleanup pass removes it a release early and breaks every open tab.
    await resolver.setCreaSettings(input({ matchingKeyingActive: true }))

    expect(writeSettings).toHaveBeenCalled()
    expect(updateHomeCommunity).not.toHaveBeenCalled()
  })

  it('switches ON with what it was asked for', async () => {
    // ⛔ Measured gap, and it was the wrong one to have: hardcoding the write to
    // `false` left all five tests green. The only argument assertion in the file
    // pinned the OFF direction, so the one-line typo that makes the paid switch
    // impossible to turn ON would have shipped.
    await resolver.setCreaMatchingKeying(true)

    expect(updateHomeCommunity).toHaveBeenCalledWith({ matchingKeyingActive: true })
  })

  it('switches OFF as readily as ON', async () => {
    expect(await resolver.setCreaMatchingKeying(false)).toBe(false)
    expect(updateHomeCommunity).toHaveBeenCalledWith({ matchingKeyingActive: false })
  })

  it('reads the switch before it writes the settings', async () => {
    // ⚠️ Order, and the reason is a failure rather than tidiness: this read serves a
    // field no client selects any more, and a transient failure of it must not fail a
    // save that has already committed.
    const order: string[] = []
    isActive.mockImplementation(async () => {
      order.push('read')
      return true
    })
    writeSettings.mockImplementation(async () => {
      order.push('write')
      return storedSettings
    })

    await resolver.setCreaSettings(input())

    expect(order).toEqual(['read', 'write'])
  })

  // ⛔ The whole answer, for the read and for the save: every setting the page shows, each
  // filled from where it lives. The type already refuses a missing or an extra field - what
  // it cannot see is a field filled from the wrong source, and nothing else asserts the value
  // of `defaultModel` or of the keying switch in the read.
  it('reads every setting the page shows, each from where it lives', async () => {
    // Off here and on in the save below, so neither answer can be a constant.
    isActive.mockResolvedValue(false)

    expect(await resolver.creaSettings()).toStrictEqual({
      model: 'claude-opus-5',
      effort: 'high',
      defaultModel: 'claude-sonnet-5',
      fastMode: true,
      matchingKeyingActive: false,
      firstCreationSigner: null,
    })
  })

  it('answers a save with every setting the page shows', async () => {
    // Asked for `max`, stored `high`: the answer is what the write returned, not the input.
    expect(await resolver.setCreaSettings(input({ effort: 'max' }))).toStrictEqual({
      model: 'claude-opus-5',
      effort: 'high',
      defaultModel: 'claude-sonnet-5',
      fastMode: true,
      matchingKeyingActive: true,
      firstCreationSigner: null,
    })
  })
})

describe('the signer of the first creation', () => {
  const resolver = new CreaResolver()
  const peter = {
    id: 7,
    firstName: 'Peter',
    lastName: 'Lustig',
    alias: 'PeterL',
    deletedAt: null,
    role: { role: 'ADMIN' },
  }
  const described = {
    userId: 7,
    firstName: 'Peter',
    lastName: 'Lustig',
    alias: 'PeterL',
    role: 'ADMIN',
    eligible: true,
    reason: '',
  }

  beforeEach(() => {
    jest.resetAllMocks()
    readSettings.mockResolvedValue({ model: null, effort: 'high', fastMode: false })
  })

  it('stores an account that may sign and answers it', async () => {
    findSigner.mockResolvedValue(peter)

    expect(await resolver.setFirstCreationSigner(7)).toEqual(described)
    expect(setSignerId).toHaveBeenCalledWith(7)
  })

  it.each([
    ['NOT_FOUND', null],
    ['NOT_MODERATION', { ...peter, role: null }],
    ['SCOPED', { ...peter, role: { role: 'MODERATOR', visibleCreationGroups: '["feuerwehr"]' } }],
  ])('refuses an account that may not, and stores nothing: %s', async (reason, user) => {
    findSigner.mockResolvedValue(user)

    await expect(resolver.setFirstCreationSigner(7)).rejects.toThrow(
      `FIRST_CREATION_SIGNER_UNAVAILABLE: ${reason}`,
    )
    expect(setSignerId).not.toHaveBeenCalled()
  })

  it('clears on null', async () => {
    expect(await resolver.setFirstCreationSigner(null)).toBeNull()
    expect(setSignerId).toHaveBeenCalledWith(null)
  })

  it('refuses an omitted argument rather than reading it as null', async () => {
    await expect(resolver.setFirstCreationSigner(undefined)).rejects.toThrow(
      'FIRST_CREATION_SIGNER_ARGUMENT_MISSING',
    )
    expect(setSignerId).not.toHaveBeenCalled()
  })

  it.each([
    ['who signs', peter, described],
    [
      'who can no longer sign, and why',
      { ...peter, deletedAt: new Date() },
      { ...described, eligible: false, reason: 'DELETED' },
    ],
  ])('shows on the settings %s', async (_, user, firstCreationSigner) => {
    signerId.mockResolvedValue(7)
    findSigner.mockResolvedValue(user)

    expect(await resolver.creaSettings()).toMatchObject({ firstCreationSigner })
  })
})
