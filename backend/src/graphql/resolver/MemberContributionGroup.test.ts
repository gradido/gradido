import {
  ApolloServerTestClient,
  cleanDB,
  creationGroupIdsOf,
  resetToken,
  testEnvironment,
} from '@test/helpers'
import {
  AppDatabase,
  ContributionCreationGroup as DbContributionCreationGroup,
  ContributionMessage as DbContributionMessage,
  dbInsertCreationGroup,
} from 'database'
import { getLogger as originalGetLogger } from 'log4js'
import { ContributionMessageType } from '@/graphql/enum/ContributionMessageType'
import { userFactoryDrizzle } from '@/seeds/factory/user'
import { createContribution, login, updateContribution } from '@/seeds/graphql/mutations'
import { bibiBloxberg } from '@/seeds/users/bibi-bloxberg'

// Group functions: whoever may change a contribution may change its group, or take it away.
// Not sent keeps the group (a client without the field must not empty it); `[]` takes it away;
// the record of the change holds the groups before it, for the moderator.

jest.mock('core', () => {
  const originalModule = jest.requireActual('core')
  return {
    __esModule: true,
    ...originalModule,
    sendEmailTranslated: jest.fn(),
  }
})

let mutate: ApolloServerTestClient['mutate']
let db: AppDatabase
let garden: number
let choir: number
const contributionDate = new Date().toString()

async function submitted(memo: string, creationGroupIds: number[]): Promise<number> {
  const { data } = await mutate({
    mutation: createContribution,
    variables: { amount: '100', memo, contributionDate, creationGroupIds },
  })
  return data.createContribution.id
}

function change(contributionId: number, memo: string, creationGroupIds?: number[]) {
  return mutate({
    mutation: updateContribution,
    variables: { contributionId, amount: '100', memo, contributionDate, creationGroupIds },
  })
}

async function groupsOf(contributionId: number): Promise<number[]> {
  const links = await DbContributionCreationGroup.find({ where: { contributionId } })
  return links.map(({ creationGroupId }) => creationGroupId)
}

async function recordsOf(contributionId: number): Promise<string[]> {
  const records = await DbContributionMessage.find({
    where: { contributionId, type: ContributionMessageType.HISTORY },
    order: { id: 'ASC' },
  })
  return records.map(({ message }) => message)
}

beforeAll(async () => {
  const testEnv = await testEnvironment(originalGetLogger('apollo'))
  mutate = testEnv.mutate
  db = testEnv.db
  await cleanDB()
  await dbInsertCreationGroup({ tag: 'garden', name: 'Garden' })
  await dbInsertCreationGroup({ tag: 'choir', name: 'Choir' })
  ;[garden, choir] = await creationGroupIdsOf(['garden', 'choir'])
  await userFactoryDrizzle(bibiBloxberg)
})

beforeEach(async () => {
  resetToken()
  await mutate({ mutation: login, variables: { email: 'bibi@bloxberg.de', password: 'Aa12345_' } })
})

afterAll(async () => {
  await cleanDB()
  await db.destroy()
})

describe('a member changes the group of their contribution', () => {
  it('keeps the group where the change sends none', async () => {
    const id = await submitted('dug the beds of the garden', [garden])
    const { errors } = await change(id, 'dug and watered the beds of the garden')
    expect(errors).toBeUndefined()
    expect(await groupsOf(id)).toEqual([garden])
  })

  it('moves the contribution to another group, the old one in the record', async () => {
    const id = await submitted('sang with the choir at the fair', [garden])
    const { errors } = await change(id, 'sang with the choir at the fair', [choir])
    expect(errors).toBeUndefined()
    expect(await groupsOf(id)).toEqual([choir])
    expect(await recordsOf(id)).toEqual([expect.stringMatching(/\n\s*---\n\s*#garden$/)])
  })

  it('takes the group away with none sent, and a record of the group taken', async () => {
    const id = await submitted('planted beans in the garden', [garden])
    const { errors } = await change(id, 'planted beans in the garden', [])
    expect(errors).toBeUndefined()
    expect(await groupsOf(id)).toEqual([])
    expect(await recordsOf(id)).toEqual([expect.stringMatching(/\n\s*---\n\s*#garden$/)])
  })

  it('records none where the contribution had no group', async () => {
    const id = await submitted('swept the hall after the fair', [])
    await change(id, 'swept the hall after the fair', [garden])
    expect(await groupsOf(id)).toEqual([garden])
    expect(await recordsOf(id)).toEqual([expect.stringMatching(/\n\s*---\n\s*$/)])
  })

  it('refuses a change that changes nothing, the same group sent', async () => {
    const id = await submitted('mended the fence of the garden', [garden])
    const { errors } = await change(id, 'mended the fence of the garden', [garden])
    expect(errors?.[0].message).toBe("the contribution wasn't changed at all")
    expect(await recordsOf(id)).toEqual([])
  })
})
