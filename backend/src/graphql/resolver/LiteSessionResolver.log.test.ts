// AI-GENERATED — not an architecture reference
// The answer of startLiteSession carries the token that opens the account for 30 days: the
// resolver marks the request (requestBudget.liteTokensServed), and the request log leaves an
// answer so marked out (server/plugins.test.ts). The log plugin runs only outside development,
// so the tests through the server (LiteSessionResolver.test.ts) never see it: the mark is
// read here, at the resolver, with the table replaced.
import { User as DbUser, dbStartLiteSession } from 'database'
import { Context, newRequestBudget } from '@/server/context'
import { LiteSessionResolver } from './LiteSessionResolver'

jest.mock('database', () => ({
  ...jest.requireActual('database'),
  dbStartLiteSession: jest.fn(),
}))

const contextOf = (): Context =>
  ({
    token: 'the session of the hour',
    setHeaders: [],
    user: { id: 7 } as DbUser,
    requestBudget: newRequestBudget(),
  }) as unknown as Context

describe('startLiteSession', () => {
  it('marks its request, so the request log leaves the answer out', async () => {
    const context = contextOf()
    const token = await new LiteSessionResolver().startLiteSession(context)
    expect(token).toMatch(/^lite_/)
    expect(context.requestBudget.liteTokensServed).toBe(1)
    expect(dbStartLiteSession).toHaveBeenCalledWith(7, expect.any(Buffer), expect.any(Date))
  })
})
