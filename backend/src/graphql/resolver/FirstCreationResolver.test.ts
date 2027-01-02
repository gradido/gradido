// AI-GENERATED — not an architecture reference
// Unit test: whom and what the resolver hands to the interaction, and how a failure of it reaches
// the client. The flow is tested in interactions/firstCreation/*.test.ts, a few runs through
// Apollo against the database in FirstCreationResolver.database.test.ts.
import type { Context } from '@/server/context'

class mockLogError extends Error {}
const mockInteraction = {
  readFirstCreationStatus: jest.fn(),
  skipFirstCreation: jest.fn(),
  startFirstCreationTest: jest.fn(),
  submitFirstCreation: jest.fn(),
}
const mockUser = { id: 42 }

jest.mock('@/interactions/firstCreation/FirstCreation.context', () => mockInteraction)
jest.mock('@/server/LogError', () => ({ LogError: mockLogError }))
jest.mock('@/server/context', () => ({
  getUser: () => mockUser,
  getClientTimezoneOffset: () => -60,
}))

type ResolverModule = typeof import('./FirstCreationResolver')
let resolver: InstanceType<ResolverModule['FirstCreationResolver']>

const context = {} as Context
const view = { state: 'DONE', eligible: false }
const entries = [{ catalogKey: 'retiree' }]

beforeAll(async () => {
  resolver = new (await import('./FirstCreationResolver')).FirstCreationResolver()
})

beforeEach(() => {
  jest.resetAllMocks()
})

describe('FirstCreationResolver', () => {
  it('answers the status of the member who asks', async () => {
    mockInteraction.readFirstCreationStatus.mockResolvedValue(view)

    expect(await resolver.firstCreationStatus(context)).toBe(view)
    expect(mockInteraction.readFirstCreationStatus).toHaveBeenCalledWith(mockUser, -60)
  })

  it('submits the entries and answers the view', async () => {
    mockInteraction.submitFirstCreation.mockResolvedValue({ success: true, value: view })

    expect(await resolver.submitFirstCreation(entries, context)).toBe(view)
    expect(mockInteraction.submitFirstCreation).toHaveBeenCalledWith(mockUser, entries, -60)
  })

  it('throws the code of a refused submit', async () => {
    mockInteraction.submitFirstCreation.mockResolvedValue({
      success: false,
      error: new Error('FIRST_CREATION_ALREADY_RUNNING'),
    })

    await expect(resolver.submitFirstCreation(entries, context)).rejects.toThrow(
      'FIRST_CREATION_ALREADY_RUNNING',
    )
  })

  it('skips for the member who asks', async () => {
    expect(await resolver.skipFirstCreation(context)).toBe(true)
    expect(mockInteraction.skipFirstCreation).toHaveBeenCalledWith(mockUser)
  })

  it('starts the function test in the mode asked for', async () => {
    mockInteraction.startFirstCreationTest.mockResolvedValue({ success: true })

    expect(await resolver.startFirstCreationTest(false, context)).toBe(true)
    expect(mockInteraction.startFirstCreationTest).toHaveBeenCalledWith(mockUser, false, -60)
  })

  it('throws the code of a refused function test', async () => {
    mockInteraction.startFirstCreationTest.mockResolvedValue({
      success: false,
      error: new Error('FIRST_CREATION_TEST_REFUSED: IS_SIGNER'),
    })

    await expect(resolver.startFirstCreationTest(true, context)).rejects.toThrow(
      'FIRST_CREATION_TEST_REFUSED: IS_SIGNER',
    )
  })
})
