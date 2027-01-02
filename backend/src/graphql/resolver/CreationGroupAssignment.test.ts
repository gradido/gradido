import { RoleNames } from '@enum/RoleNames'
import {
  ApolloServerTestClient,
  cleanDB,
  creationGroupIdsOf,
  resetToken,
  testEnvironment,
} from '@test/helpers'
import {
  AppDatabase,
  Contribution as DbContribution,
  DbUser,
  dbInsertContributionCreationGroups,
  dbInsertCreationGroup,
  dbUpdateUserRoleVisibleCreationGroups,
  dbUpsertUserRole,
} from 'database'
import { getLogger as originalGetLogger } from 'log4js'
import { userFactoryDrizzle } from '@/seeds/factory/user'
import {
  adminCreateContribution,
  assignContributionCreationGroups,
  createContribution,
  login,
} from '@/seeds/graphql/mutations'
import { adminListContributions } from '@/seeds/graphql/queries'
import { bibiBloxberg } from '@/seeds/users/bibi-bloxberg'
import { peterLustig } from '@/seeds/users/peter-lustig'

// Group functions: the group field is the ONLY thing that puts a contribution into a
// group. A "#word" in the memo is ordinary text -- it must not pull a contribution into a
// group's search results, nor into that group's moderator scope, which is a real access
// boundary. Nothing reads the memo for a group.

jest.mock('core', () => {
  const originalModule = jest.requireActual('core')
  return {
    __esModule: true,
    ...originalModule,
    sendContributionConfirmedEmail: jest.fn(),
    sendContributionDeniedEmail: jest.fn(),
    sendContributionDeletedEmail: jest.fn(),
    sendEmailTranslated: jest.fn(),
  }
})

// The links of a contribution go to the database and can be made to fail once.
jest.mock('database', () => {
  const original = jest.requireActual('database')
  return {
    __esModule: true,
    ...original,
    dbInsertContributionCreationGroups: jest.fn(original.dbInsertContributionCreationGroups),
  }
})

let mutate: ApolloServerTestClient['mutate']
let query: ApolloServerTestClient['query']
let db: AppDatabase
let testEnv: {
  mutate: ApolloServerTestClient['mutate']
  query: ApolloServerTestClient['query']
  db: AppDatabase
}

// Every memo mentions "#music". Only the third one actually belongs to that group.
const UNCONVERTED = 'assignment test contribution about #music'
const ASSIGNED_ELSEWHERE = 'assignment test thanks everyone, #music was great'
const ASSIGNED_MUSIC = 'assignment test the choir rehearsal'
const DELIBERATELY_NONE = 'assignment test just a note, #music played in the background'
const WRITTEN_BY_MODERATOR = 'assignment test filed by a moderator, #music was mentioned'

beforeAll(async () => {
  testEnv = await testEnvironment(originalGetLogger('apollo'))
  mutate = testEnv.mutate
  query = testEnv.query
  db = testEnv.db
  await cleanDB()
})

afterAll(async () => {
  await cleanDB()
  await db.destroy()
})

const loginAs = async (email: string): Promise<void> => {
  resetToken()
  await mutate({ mutation: login, variables: { email, password: 'Aa12345_' } })
}

// Fail loudly when a fixture does not get created — a silently missing contribution turns
// every assertion below into a puzzle about the wrong thing.
async function submit(memo: string, creationGroups: string[]): Promise<void> {
  const { errors } = await mutate({
    mutation: createContribution,
    variables: {
      amount: '100',
      memo,
      contributionDate: new Date().toString(),
      creationGroupIds: await creationGroupIdsOf(creationGroups),
    },
  })
  if (errors) {
    throw new Error(`could not create fixture "${memo}": ${JSON.stringify(errors)}`)
  }
}

async function listMemos(creationGroup?: string): Promise<string[]> {
  const {
    data: {
      adminListContributions: { contributionList },
    },
  } = await query({
    query: adminListContributions,
    variables: {
      paginated: { pageSize: 100 },
      filter: creationGroup
        ? { creationGroupId: (await creationGroupIdsOf([creationGroup]))[0] }
        : {},
    },
  })
  return contributionList.map((contribution: { memo: string }) => contribution.memo)
}

const groupsShownFor = async (memo: string): Promise<string[]> => {
  const {
    data: {
      adminListContributions: { contributionList },
    },
  } = await query({ query: adminListContributions, variables: { paginated: { pageSize: 100 } } })
  const found = contributionList.find(
    (contribution: { memo: string }) => contribution.memo === memo,
  )
  return (found?.creationGroups ?? []).map((tag: { tag: string }) => tag.tag)
}

describe('only the group field puts a contribution into a group', () => {
  let author: DbUser

  beforeAll(async () => {
    await userFactoryDrizzle(peterLustig) // administrator
    author = await userFactoryDrizzle(bibiBloxberg)

    for (const tag of ['music', 'sports']) {
      await dbInsertCreationGroup({ tag })
    }

    await loginAs('bibi@bloxberg.de')
    await submit(UNCONVERTED, [])
    await submit(ASSIGNED_ELSEWHERE, ['sports'])
    await submit(ASSIGNED_MUSIC, ['music'])
    await submit(DELIBERATELY_NONE, [])
    resetToken()

    await loginAs('peter@lustig.de')

    // Filed by a moderator for the member. This form has no group field, so the memo is
    // the moderator's own wording -- a "#word" in it must not choose a group.
    const { errors } = await mutate({
      mutation: adminCreateContribution,
      variables: {
        email: 'bibi@bloxberg.de',
        amount: '100',
        memo: WRITTEN_BY_MODERATOR,
        creationDate: new Date().toString(),
      },
    })
    if (errors) {
      throw new Error(`could not create admin fixture: ${JSON.stringify(errors)}`)
    }
  })

  afterAll(() => {
    resetToken()
  })

  // Everything goes through the field. A hashtag on its own means nothing any more.
  it('does not put a contribution into a group just because its memo names one', async () => {
    expect(await listMemos('music')).not.toContain(UNCONVERTED)
    expect(await groupsShownFor(UNCONVERTED)).toEqual([])
  })

  it('finds a contribution that really is in the group', async () => {
    expect(await listMemos('music')).toContain(ASSIGNED_MUSIC)
  })

  // The stamp is what tells "deliberately no group" apart from "never said anything". The
  // submission field pre-fills from the last contribution that carries one, and would not
  // complain if it went missing. Submitting writes it either way -- a group was chosen, or none
  // was -- and it rides along on the insert, so a change to that path could drop it without a
  // single other test noticing.
  it('stamps every submission, whether or not a group was chosen', async () => {
    const withGroup = await DbContribution.findOneOrFail({ where: { memo: ASSIGNED_MUSIC } })
    const withoutGroup = await DbContribution.findOneOrFail({ where: { memo: DELIBERATELY_NONE } })
    expect(withGroup.creationGroupsSetAt).toBeInstanceOf(Date)
    expect(withoutGroup.creationGroupsSetAt).toBeInstanceOf(Date)
  })

  it('ignores a hashtag in a contribution assigned to another group', async () => {
    // The memo says "#music", the group field says sports. The field wins.
    expect(await listMemos('music')).not.toContain(ASSIGNED_ELSEWHERE)
    expect(await groupsShownFor(ASSIGNED_ELSEWHERE)).toEqual(['sports'])
  })

  it('ignores a hashtag in a contribution deliberately set to no group', async () => {
    expect(await listMemos('music')).not.toContain(DELIBERATELY_NONE)
    expect(await groupsShownFor(DELIBERATELY_NONE)).toEqual([])
  })

  it('counts everything without a group as untagged, hashtag or not', async () => {
    const roleId = await dbUpsertUserRole(author.id, RoleNames.MODERATOR)
    await dbUpdateUserRoleVisibleCreationGroups(roleId, JSON.stringify(['*untagged']))

    await loginAs('bibi@bloxberg.de')
    const memos = await listMemos()
    expect(memos).toContain(DELIBERATELY_NONE)
    // Both of these carry "#music" in the text and no link, so both are untagged.
    expect(memos).toContain(UNCONVERTED)
    expect(memos).not.toContain(ASSIGNED_MUSIC)
  })

  // The admin form offers no group field at all, so the memo is the moderator's own
  // wording -- all the more reason a "#word" in it must not choose a group.
  it('does not let a hashtag choose the group of a contribution filed by a moderator', async () => {
    expect(await listMemos('music')).not.toContain(WRITTEN_BY_MODERATOR)
    expect(await groupsShownFor(WRITTEN_BY_MODERATOR)).toEqual([])
  })

  it('files nothing where the groups of a contribution cannot be stored', async () => {
    const memo = 'assignment test whose groups are refused'
    await loginAs('bibi@bloxberg.de')
    jest.mocked(dbInsertContributionCreationGroups).mockRejectedValueOnce(new Error('refused'))
    await expect(submit(memo, ['music'])).rejects.toThrow('CONTRIBUTION_NOT_STORED')
    await expect(DbContribution.findOneBy({ memo })).resolves.toBeNull()
    await loginAs('peter@lustig.de')
  })

  // A move onto a group that does not exist is refused, and the contribution keeps the group it
  // had: emptying its groups would take it out of every group queue at once.
  it('refuses to move a contribution onto a group that does not exist', async () => {
    await loginAs('peter@lustig.de')
    const contribution = await DbContribution.findOneOrFail({ where: { memo: ASSIGNED_MUSIC } })
    const { errors } = await mutate({
      mutation: assignContributionCreationGroups,
      variables: {
        contributionId: contribution.id,
        creationGroupIds: [(await creationGroupIdsOf(['music']))[0] + 1000],
      },
    })
    expect(errors?.[0]?.message).toContain('Unknown creation group(s)')
    expect(await groupsShownFor(ASSIGNED_MUSIC)).toEqual(['music'])
  })

  it('keeps a hashtag out of a foreign moderator scope', async () => {
    const roleId = await dbUpsertUserRole(author.id, RoleNames.MODERATOR)
    await dbUpdateUserRoleVisibleCreationGroups(roleId, JSON.stringify(['music']))

    await loginAs('bibi@bloxberg.de')
    const memos = await listMemos()
    // The whole point: a music moderator must not reach a sports contribution just
    // because its author wrote "#music" in the text.
    expect(memos).not.toContain(ASSIGNED_ELSEWHERE)
    expect(memos).toContain(ASSIGNED_MUSIC)
    // Says "#music", is linked to nothing: out of the music moderator's reach.
    expect(memos).not.toContain(UNCONVERTED)
  })
})
