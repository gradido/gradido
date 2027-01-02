// AI-GENERATED — not an architecture reference
// Unit test: the arguments the wallet's number of waiting creations (MG3) hands findContributions
// -- the filter, the scope and the choice adminListContributions hands it for `waitingForModeration`
// of the start page. That they count the same rows runs with a database
// (ModerationWaitingResolver.test.ts).
//
// Written to run under jest and `bun test --isolate` alike (AGENTS.md): the fakes are declared
// before `jest.mock`, the factory hands out its own, and the module is imported in `beforeAll`.

const mockFindContributions = jest.fn()
const mockParseModeratorScope = jest.fn()

jest.mock('./findContributions', () => ({
  findContributions: mockFindContributions,
  parseModeratorScope: mockParseModeratorScope,
  HANDLED_FILTER: '*handled',
  UNTAGGED_FILTER: '*untagged',
}))

type ScopeModule = typeof import('./moderatorCreationGroupScope')
let countOpenContributions: ScopeModule['countOpenContributions']
let handledCreationGroupsOfRole: ScopeModule['handledCreationGroupsOfRole']
let handledSupportGroupsOfRole: ScopeModule['handledSupportGroupsOfRole']

beforeAll(async () => {
  ;({ countOpenContributions, handledCreationGroupsOfRole, handledSupportGroupsOfRole } =
    await import('./moderatorCreationGroupScope'))
})

// reset, not only clear: a `mock…Once` a test left unused must not answer in the next one
beforeEach(() => {
  jest.resetAllMocks()
  mockFindContributions.mockResolvedValue([[], 4])
})

const CHOICE = JSON.stringify({ groupIds: [3], untagged: true })

// the arguments after the page: the filter, no relations, the count alone, the moderator's scope, and what '*handled' stands for
const handedOn = () => mockFindContributions.mock.calls[0].slice(1)

describe('countOpenContributions', () => {
  it('counts with the start page\'s conditions: open, waiting for the moderation or the member, no resubmission to come, "Meine Gruppen"', async () => {
    expect(
      await countOpenContributions({
        role: 'ADMIN',
        visibleCreationGroups: null,
        handledCreationGroups: null,
      }),
    ).toBe(4)
    expect(handedOn()).toEqual([
      expect.objectContaining({
        statusFilter: ['PENDING', 'IN_PROGRESS'],
        hideResubmission: true,
        creationGroup: '*handled',
      }),
      { user: false, messages: false },
      true,
      { tags: [], seesAllCreationGroups: true, seesUntagged: true },
      null,
    ])
  })

  it('hands on the choice of whoever sees every group, and no scope for an administrator', async () => {
    await countOpenContributions({
      role: 'ADMIN',
      visibleCreationGroups: null,
      handledCreationGroups: CHOICE,
    })
    expect(handedOn().slice(3)).toEqual([
      { tags: [], seesAllCreationGroups: true, seesUntagged: true },
      { groupIds: [3], untagged: true, off: false },
    ])
  })

  it('holds a moderator with an assigned scope to it, and the choice in the row does not count', async () => {
    mockParseModeratorScope.mockReturnValue(['choir'])
    await countOpenContributions({
      role: 'MODERATOR',
      visibleCreationGroups: '["choir"]',
      handledCreationGroups: CHOICE,
    })
    expect(mockParseModeratorScope).toHaveBeenCalledWith('["choir"]')
    expect(handedOn().slice(3)).toEqual([
      { tags: ['choir'], seesAllCreationGroups: false, seesUntagged: false },
      null,
    ])
  })
})

// MG5: every role who sees every group may switch a column off for itself -- moderators take turns
// (Bernd, 25.11.2026)
describe('handledCreationGroupsOfRole', () => {
  it('reads "off" of the creations of every role who sees every group', () => {
    const holder = {
      visibleCreationGroups: null,
      handledCreationGroups: JSON.stringify({ groupIds: [3], untagged: true, off: true }),
    }
    for (const role of ['ADMIN', 'MODERATOR', 'MODERATOR_AI']) {
      expect(handledCreationGroupsOfRole({ role, ...holder })).toEqual({
        groupIds: [3],
        untagged: true,
        off: true,
      })
    }
  })
})

// "Meine Gruppen" of the support (MG2b): the same rule, over the support's own column
describe('handledSupportGroupsOfRole', () => {
  const SUPPORT = JSON.stringify({ groupIds: [5], untagged: false })

  it('reads the column "Support" of whoever sees every group, never the creations\'', () => {
    const chose = { role: 'ADMIN', visibleCreationGroups: null, handledSupportGroups: SUPPORT }
    expect(handledSupportGroupsOfRole(chose)).toEqual({
      groupIds: [5],
      untagged: false,
      off: false,
    })
    const choseCreationsOnly = {
      role: 'ADMIN',
      visibleCreationGroups: null,
      handledCreationGroups: CHOICE,
      handledSupportGroups: null,
    }
    expect(handledSupportGroupsOfRole(choseCreationsOnly)).toBeNull()
  })

  it('reads "off" of the support of every role who sees every group', () => {
    const holder = {
      visibleCreationGroups: null,
      handledSupportGroups: JSON.stringify({ groupIds: [5], untagged: false, off: true }),
    }
    for (const role of ['ADMIN', 'MODERATOR', 'MODERATOR_AI']) {
      expect(handledSupportGroupsOfRole({ role, ...holder })).toEqual({
        groupIds: [5],
        untagged: false,
        off: true,
      })
    }
  })

  it('gives a moderator with an assigned scope no choice, whatever stands in the row', () => {
    mockParseModeratorScope.mockReturnValue(['choir'])
    expect(
      handledSupportGroupsOfRole({
        role: 'MODERATOR',
        visibleCreationGroups: '["choir"]',
        handledSupportGroups: SUPPORT,
      }),
    ).toBeNull()
  })
})
