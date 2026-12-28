// AI-GENERATED — not an architecture reference
// Unit test: the effort a Crea call goes out with, whatever the row holds.
//
// Written to run under jest (today) and `bun test --isolate` (later) alike, as
// dht-node/src/dht_node/validateCommunity.test.ts is: the fakes are declared before `jest.mock`, and the module under
// test is imported in `beforeAll`, after every mock is registered.
import type { resolveCreaModelParams as resolveCreaModelParamsType } from './settings'

const mockDbSelectCreaSettings = jest.fn()

jest.mock('database', () => ({
  dbSelectCreaSettings: mockDbSelectCreaSettings,
  dbUpsertCreaModerationSettings: jest.fn(),
}))
jest.mock('@/config', () => ({ CONFIG: { ANTHROPIC_MODEL: 'claude-default' } }))

let resolveCreaModelParams: typeof resolveCreaModelParamsType

beforeAll(async () => {
  ;({ resolveCreaModelParams } = await import('./settings'))
})

beforeEach(() => {
  mockDbSelectCreaSettings.mockReset()
})

it('thinks at the stored effort, on the stored model', async () => {
  mockDbSelectCreaSettings.mockResolvedValue({
    model: 'claude-stored',
    effort: 'high',
    fastMode: true,
  })

  await expect(resolveCreaModelParams()).resolves.toEqual({
    model: 'claude-stored',
    thinking: { type: 'adaptive' },
    effort: 'high',
    maxTokens: 16000,
    fastMode: true,
  })
})

it.each([[{ model: null, effort: 'disabled', fastMode: false }], [null]])(
  'thinks at low effort on the default model with the row %j',
  async (row) => {
    mockDbSelectCreaSettings.mockResolvedValue(row)

    await expect(resolveCreaModelParams()).resolves.toMatchObject({
      model: 'claude-default',
      thinking: { type: 'adaptive' },
      effort: 'low',
    })
  },
)
