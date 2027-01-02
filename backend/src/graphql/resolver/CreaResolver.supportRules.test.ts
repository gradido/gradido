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
    const saved = { ...NEWEST, id: 5, text: 'Ours, and short' }
    mockSelectNewest.mockResolvedValueOnce(NEWEST).mockResolvedValueOnce(saved)
    expect(await resolver.setCreaSupportRules('Ours, and short', 4, context)).toBe(saved)
    expect(mockInsert).toHaveBeenCalledWith({ text: 'Ours, and short', basedOn: 4, createdBy: 7 })
  })

  it('begins with none', async () => {
    mockSelectNewest.mockResolvedValueOnce(undefined)
    expect(await resolver.setCreaSupportRules('Ours', 0, context)).toBe(NEWEST)
    expect(mockInsert).toHaveBeenCalledWith({ text: 'Ours', basedOn: 0, createdBy: 7 })
  })

  it('writes nothing upon rules that are not the ones in force', async () => {
    for (const basedOn of [0, 3, 5, 999999]) {
      await expect(resolver.setCreaSupportRules('Mine', basedOn, context)).rejects.toThrow(
        'CREA_SUPPORT_RULES_CHANGED',
      )
    }
    expect(mockInsert).not.toHaveBeenCalled()
  })

  it('says so where somebody else saves at the same moment', async () => {
    mockInsert.mockResolvedValue({ success: false })
    await expect(resolver.setCreaSupportRules('Mine', 4, context)).rejects.toThrow(
      'CREA_SUPPORT_RULES_CHANGED',
    )
  })

  it("never answers somebody else's rules as the ones just saved", async () => {
    mockSelectNewest
      .mockResolvedValueOnce(NEWEST)
      .mockResolvedValueOnce({ ...NEWEST, id: 6, text: 'Theirs' })
    await expect(resolver.setCreaSupportRules('Mine', 4, context)).rejects.toThrow(
      'CREA_SUPPORT_RULES_CHANGED',
    )
    expect(mockInsert).toHaveBeenCalledTimes(1)
  })

  it('takes the same words once more, after the first answer got lost', async () => {
    expect(await resolver.setCreaSupportRules('Ours', 3, context)).toBe(NEWEST)
    expect(mockInsert).not.toHaveBeenCalled()
  })

  it('tells of a failed query without the rules in it', async () => {
    mockInsert.mockRejectedValue(new Error('Failed query … params: Mine'))
    await expect(resolver.setCreaSupportRules('Mine', 4, context)).rejects.toThrow(
      /^Unable to save Crea's rules$/,
    )
  })

  it('takes an empty text, and none that is too long', async () => {
    mockInsert.mockImplementation(({ text, basedOn }) => {
      mockSelectNewest.mockResolvedValue({ ...NEWEST, id: basedOn + 1, text })
      return Promise.resolve({ success: true })
    })
    expect(await resolver.setCreaSupportRules('', 4, context)).toMatchObject({ id: 5, text: '' })

    const longest = 'x'.repeat(CREA_SUPPORT_RULES_MAX_CHARS)
    expect(await resolver.setCreaSupportRules(longest, 5, context)).toMatchObject({ id: 6 })
    await expect(resolver.setCreaSupportRules(`${longest}x`, 6, context)).rejects.toThrow(
      'CREA_SUPPORT_RULES_TOO_LONG',
    )
    expect(mockInsert).toHaveBeenCalledTimes(2)
  })
})
