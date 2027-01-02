// AI-GENERATED — not an architecture reference
// Unit test: what findContributions makes of the admin's filter. Which rows that selects is shown
// in database/src/queries/contributions.test.ts.

import { Paginated } from '@arg/Paginated'

const mockDbCountContributions = jest.fn()

jest.mock('database', () => ({
  dbCountContributions: mockDbCountContributions,
  dbSelectContributionsPage: jest.fn(),
  dbSelectContributionsPageWithUser: jest.fn(),
  dbSelectContributionsPageWithUserAndMessages: jest.fn(),
}))

type FindContributionsModule = typeof import('./findContributions')
let findContributions: FindContributionsModule['findContributions']
let creationGroupFilter: FindContributionsModule['creationGroupFilter']

beforeAll(async () => {
  ;({ findContributions, creationGroupFilter } = await import('./findContributions'))
})

beforeEach(() => {
  mockDbCountContributions.mockReset()
  mockDbCountContributions.mockResolvedValue(4)
})

describe('creationGroupFilter', () => {
  it('reads a group by its id, and the two tokens', () => {
    expect(creationGroupFilter({ creationGroupId: 3 })).toBe(3)
    expect(creationGroupFilter({ creationGroup: '*untagged' })).toBe('UNGROUPED')
    expect(creationGroupFilter({ creationGroup: '*grouped' })).toBe('GROUPED')
  })

  it('narrows nothing where no group is chosen, and refuses a token it does not know', () => {
    expect(creationGroupFilter({ creationGroup: '', creationGroupId: null })).toBeNull()
    expect(() => creationGroupFilter({ creationGroup: 'choir' })).toThrow(
      'Unknown creation group filter',
    )
  })
})

describe('findContributions', () => {
  const page = new Paginated()
  const noRelations = { user: false, messages: false }
  const choice = { groupIds: [3], untagged: true, off: false }

  it('puts the choice of the moderator in the place of "*handled"', async () => {
    const filter = { creationGroup: '*handled' }
    await findContributions(page, filter, noRelations, true, undefined, choice)
    await findContributions(page, filter, noRelations, true)
    expect(mockDbCountContributions.mock.calls.map(([{ group }]) => group)).toEqual([choice, null])
  })

  it('takes deleted ones along and hides a resubmission only where asked to', async () => {
    await findContributions(page, { hideResubmission: true }, noRelations, true)
    expect(mockDbCountContributions).toHaveBeenCalledWith(
      expect.objectContaining({
        withDeleted: true,
        hideResubmissionsAfter: expect.any(Date),
        onlyResubmissionsAfter: null,
      }),
    )
  })
})
