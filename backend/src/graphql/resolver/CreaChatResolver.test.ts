// AI-GENERATED — not an architecture reference
import { Uuid } from 'shared'
import { RIGHTS } from '@/auth/RIGHTS'

const mockChatWithCrea = jest.fn()
const mockGetInstance = jest.fn()
const mockRules = jest.fn()
const mockSelectNewest = jest.fn()
const mockSelectThread = jest.fn()
const mockInsertThread = jest.fn()
const mockUpdateMessages = jest.fn()

jest.mock('@/apis/anthropic/AnthropicClient', () => ({
  AnthropicClient: { getInstance: mockGetInstance },
  CreaTruncatedError: class extends Error {},
}))
jest.mock('database', () => ({
  dbSelectNewestCreaSupportRules: mockRules,
  dbSelectNewestLiveCreachatThread: mockSelectNewest,
  dbSelectCreachatThreadByIdAndUserId: mockSelectThread,
  dbInsertCreachatThread: mockInsertThread,
  dbUpdateCreachatThreadMessages: mockUpdateMessages,
  dbDeleteCreachatThreadByIdAndUserId: jest.fn(),
  dbDeleteCreachatThreadsUnusedSince: () => 0,
  driverCodeOfFailedQuery: () => 'ECONNRESET',
}))
jest.mock('@/server/context', () => ({ getUser: () => ({ id: 7 }) }))
jest.mock('@/apis/anthropic/crea/ruleset', () => ({
  buildCreaChatSystemPrompt: () => 'the moderation',
}))
jest.mock('@/apis/anthropic/crea/support/prompt', () => ({
  supportPrompt: (rules: string) => ['the support', rules],
}))

type Resolver = InstanceType<typeof import('./CreaChatResolver')['CreaChatResolver']>
type Context = Parameters<Resolver['sendMessage']>[1]

const THREAD = Uuid.v4()

describe('CreaChatResolver', () => {
  let resolver: Resolver

  const asModerator = (...rights: RIGHTS[]) =>
    ({
      role: { hasRight: (right: RIGHTS) => rights.includes(right) },
      requestBudget: { creaChatsServed: 0 },
    }) as unknown as Context

  const stored = (kind: string, turns: unknown[] = []) => ({
    success: true,
    value: { id: THREAD, kind, messages: JSON.stringify(turns) },
  })

  beforeAll(async () => {
    const { CreaChatResolver } = await import('./CreaChatResolver')
    resolver = new CreaChatResolver()
  })

  beforeEach(() => {
    for (const fake of [
      mockChatWithCrea,
      mockGetInstance,
      mockRules,
      mockSelectNewest,
      mockSelectThread,
      mockInsertThread,
      mockUpdateMessages,
    ]) {
      fake.mockReset()
    }
    mockGetInstance.mockReturnValue({ chatWithCrea: mockChatWithCrea })
    mockChatWithCrea.mockResolvedValue({ answer: 'A letter', costUsd: 0.45 })
    mockRules.mockResolvedValue({ text: 'Our rules' })
    mockSelectNewest.mockResolvedValue({ success: false })
    mockSelectThread.mockResolvedValue(stored('support'))
    mockInsertThread.mockResolvedValue({ success: true })
    mockUpdateMessages.mockResolvedValue({ success: true })
  })

  it('takes a request that names no chat for one of the moderation, whose prompt and words stay as they are', async () => {
    await resolver.sendMessage({ message: 'Judge this' }, asModerator())

    expect(mockChatWithCrea).toHaveBeenCalledWith(['the moderation'], [], 'Judge this')
    expect(mockInsertThread).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 7, kind: 'moderation' }),
    )
  })

  it("asks with the community's rules and the day in the chat of the support", async () => {
    const answer = await resolver.sendMessage(
      { message: 'Dear support', kind: 'support' },
      asModerator(RIGHTS.MANAGE_SUPPORT_TICKETS),
    )

    const [prompt, , asked] = mockChatWithCrea.mock.calls[0]
    expect(prompt).toEqual(['the support', 'Our rules'])
    expect(asked).toMatch(/^Heute ist der \d{4}-\d\d-\d\d\.\n\nDear support$/)
    expect(mockInsertThread).toHaveBeenCalledWith(expect.objectContaining({ kind: 'support' }))
    expect(answer).toMatchObject({ content: 'A letter', costUsd: 0.45 })
  })

  it('keeps what the moderator wrote and what the answer cost, not the day it was sent with', async () => {
    await resolver.sendMessage(
      { message: 'Dear support', kind: 'support' },
      asModerator(RIGHTS.MANAGE_SUPPORT_TICKETS),
    )

    expect(JSON.parse(mockUpdateMessages.mock.calls[0][2])).toEqual([
      { role: 'user', content: 'Dear support' },
      { role: 'assistant', content: 'A letter', costUsd: 0.45 },
    ])
  })

  it('hands over the answer, which is paid for, where it cannot be stored', async () => {
    mockUpdateMessages.mockRejectedValue(new Error('Failed query … params: Dear support'))
    const answer = await resolver.sendMessage(
      { message: 'Dear support', kind: 'support' },
      asModerator(RIGHTS.MANAGE_SUPPORT_TICKETS),
    )
    expect(answer).toMatchObject({ content: 'A letter', costUsd: 0.45, errorCode: null })
  })

  it('asks the support without rules where the community has none', async () => {
    mockRules.mockResolvedValue(undefined)
    await resolver.sendMessage(
      { message: 'Dear support', kind: 'support' },
      asModerator(RIGHTS.MANAGE_SUPPORT_TICKETS),
    )
    expect(mockChatWithCrea.mock.calls[0][0]).toEqual(['the support', ''])
  })

  it('opens the chat of the support to nobody without the right to handle requests', async () => {
    await expect(resolver.resumeChat(asModerator(), 'support')).rejects.toThrow('401 Unauthorized')
    await expect(
      resolver.sendMessage({ message: 'Dear support', kind: 'support' }, asModerator()),
    ).rejects.toThrow('401 Unauthorized')
    expect(mockChatWithCrea).not.toHaveBeenCalled()
  })

  it('goes on with no conversation of the other chat', async () => {
    const answer = await resolver.sendMessage(
      { message: 'Go on', threadId: THREAD.toString() },
      asModerator(),
    )
    expect(answer.errorCode).toBe('thread_not_found')
    expect(mockChatWithCrea).not.toHaveBeenCalled()
  })

  it('takes up the conversation of the chat asked for, with what each answer cost', async () => {
    mockSelectNewest.mockResolvedValue(
      stored('support', [
        { role: 'user', content: 'Dear support' },
        { role: 'assistant', content: 'A letter', costUsd: 0.45 },
      ]),
    )
    const messages = await resolver.resumeChat(
      asModerator(RIGHTS.MANAGE_SUPPORT_TICKETS),
      'support',
    )
    expect(mockSelectNewest).toHaveBeenCalledWith(7, 'support', expect.any(Date))
    expect(messages).toMatchObject([
      { content: 'Dear support', costUsd: null },
      { content: 'A letter', costUsd: 0.45 },
    ])
  })

  it('refuses a chat there is none of', async () => {
    await expect(resolver.resumeChat(asModerator(), 'sales')).rejects.toThrow()
  })

  it('pays for one message in a request, however many it asks for', async () => {
    const context = asModerator()
    await resolver.sendMessage({ message: 'One' }, context)
    await expect(resolver.sendMessage({ message: 'Two' }, context)).rejects.toThrow('Too many')
    expect(mockChatWithCrea).toHaveBeenCalledTimes(1)
  })
})
