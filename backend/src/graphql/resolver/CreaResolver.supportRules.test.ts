// AI-GENERATED — not an architecture reference
import { CREA_SUPPORT_RULES_MAX_CHARS } from 'shared'

const mockSelectNewest = jest.fn()
const mockInsert = jest.fn()

jest.mock('database', () => ({
  dbSelectNewestCreaSupportRules: mockSelectNewest,
  dbInsertCreaSupportRules: mockInsert,
  driverCodeOfFailedQuery: () => 'ECONNRESET',
}))
jest.mock('@/server/context', () => ({ getUser: () => ({ id: 7 }) }))
jest.mock('@/apis/anthropic/AnthropicClient', () => ({ AnthropicClient: {} }))
jest.mock('@/apis/anthropic/crea/records', () => ({}))
jest.mock('@/apis/anthropic/crea/settings', () => ({ CREA_EFFORTS: [] }))
jest.mock('@/apis/anthropic/crea/stub', () => ({}))
jest.mock('@/interactions/firstCreation/Signer.role', () => ({}))
jest.mock('./util/remarkForCrea', () => ({}))

type Resolver = InstanceType<typeof import('./CreaResolver')['CreaResolver']>
type Context = Parameters<Resolver['setCreaSupportRules']>[2]

const context = {} as Context
const NEWEST = { id: 4, text: 'Ours', createdAt: new Date(), createdByAlias: 'peter' }

describe("the community's rules for Crea's support letters", () => {
  let resolver: Resolver

  beforeAll(async () => {
    const { CreaResolver } = await import('./CreaResolver')
    resolver = new CreaResolver()
  })

  beforeEach(() => {
    mockSelectNewest.mockReset().mockResolvedValue(NEWEST)
    mockInsert.mockReset().mockResolvedValue({ success: true })
  })

  it('answers null where there are none', async () => {
    mockSelectNewest.mockResolvedValue(undefined)
    expect(await resolver.creaSupportRules()).toBeNull()
  })

  it('saves them in the name of the administrator, and answers what is in force', async () => {
    expect(await resolver.setCreaSupportRules('Ours', 3, context)).toBe(NEWEST)
    expect(mockInsert).toHaveBeenCalledWith({ text: 'Ours', basedOn: 3, createdBy: 7 })
  })

  it('says so where somebody else saved in between', async () => {
    mockInsert.mockResolvedValue({ success: false })
    await expect(resolver.setCreaSupportRules('Mine', 2, context)).rejects.toThrow(
      'CREA_SUPPORT_RULES_CHANGED',
    )
  })

  it('takes the same words once more, after the first answer got lost', async () => {
    mockInsert.mockResolvedValue({ success: false })
    expect(await resolver.setCreaSupportRules('Ours', 3, context)).toBe(NEWEST)
  })

  it('tells of a failed query without the rules in it', async () => {
    mockInsert.mockRejectedValue(new Error('Failed query … params: Ours'))
    await expect(resolver.setCreaSupportRules('Ours', 3, context)).rejects.toThrow(
      /^Unable to save Crea's rules$/,
    )
  })

  it('takes an empty text, and none that is too long', async () => {
    await resolver.setCreaSupportRules('', 4, context)
    expect(mockInsert).toHaveBeenCalledTimes(1)

    await resolver.setCreaSupportRules('x'.repeat(CREA_SUPPORT_RULES_MAX_CHARS), 4, context)
    expect(mockInsert).toHaveBeenCalledTimes(2)
    await expect(
      resolver.setCreaSupportRules('x'.repeat(CREA_SUPPORT_RULES_MAX_CHARS + 1), 4, context),
    ).rejects.toThrow('CREA_SUPPORT_RULES_TOO_LONG')
    expect(mockInsert).toHaveBeenCalledTimes(2)
  })
})
